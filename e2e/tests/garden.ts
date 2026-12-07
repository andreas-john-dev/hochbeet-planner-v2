import type { Page } from '@playwright/test';
import { USERS } from './fixtures';
import type { Access } from './pages';

/** Data of the mock API per user (apps/web/src/mocks/store.ts), keyed by e-mail. */
export const MOCK_API_KEY = 'hochbeet-mock-api';
/** Guest data in the browser (apps/web/src/lib/local-api/keys.ts), versioned envelope. */
export const GUEST_STORAGE_KEY = 'hochbeet-guest';
/** GUEST_STORAGE_VERSION in apps/web/src/lib/local-api/store.ts. */
export const GUEST_STORAGE_VERSION = 4;
/** Users whose mock data `seedGarden()` already wrote (test only, not read by the app). */
const SEEDED_USERS_KEY = 'e2e-seeded-users';

/** The garden view (T-73). */
export type View = 'SIMPLE' | 'EXPERT';
/**
 * View of seeded users and guests: existing tests and baselines show the expert view, like
 * users with data before T-73. Tests of the simple view pass `view: 'SIMPLE'`.
 */
export const SEED_VIEW: View = 'EXPERT';

export interface Garden {
  beds: unknown[];
  plantings: unknown[];
  /** Own plants as the catalogue lists them (`source: 'OWN'`, with `publication`). */
  ownPlants?: unknown[];
  /** Garden settings such as `{ lastFrost: '04-20' }`; the view comes from `view`. */
  settings?: { lastFrost?: string };
  /** The view of the seeded user or guest, `SEED_VIEW` (expert) unless set. */
  view?: View;
  /** Sowing batches, see `sowing()`; plantings point to them with `sowingId`. */
  sowings?: unknown[];
}

/** The garden as the app stores it: settings with the view, no `view` of its own. */
export const storedGarden = ({ view = SEED_VIEW, settings, ...garden }: Garden) => ({
  ...garden,
  settings: { lastFrost: '05-15', ...settings, view },
});

/**
 * Seeds the mock API with data for a test user (default: the normal user), in the expert view
 * unless `garden.view` says otherwise. Can be called for several users; each user's data is
 * only written once, so changes survive reloads. Replaces what `signInAs()` put there.
 */
export async function seedGarden(page: Page, garden: Garden, email: string = USERS.user.email) {
  await page.addInitScript(
    ([key, seededKey, user, data]) => {
      const seeded = JSON.parse(localStorage.getItem(seededKey) ?? '[]') as string[];
      if (seeded.includes(user)) return;
      const all = JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, unknown>;
      localStorage.setItem(key, JSON.stringify({ ...all, [user]: data }));
      localStorage.setItem(seededKey, JSON.stringify([...seeded, user]));
    },
    [MOCK_API_KEY, SEEDED_USERS_KEY, email, storedGarden(garden)] as const,
  );
}

/**
 * The view of a test user without seeded data, as `signInAs()` sets it: only while the user
 * has nothing in the mock API, so `seedGarden()` and changes in the test win.
 */
export async function seedView(page: Page, email: string, view: View) {
  await page.addInitScript(
    ([key, user, data]) => {
      const all = JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, unknown>;
      if (!(user in all)) localStorage.setItem(key, JSON.stringify({ ...all, [user]: data }));
    },
    [MOCK_API_KEY, email, storedGarden({ beds: [], plantings: [], view })] as const,
  );
}

/**
 * Seeds the guest's browser storage once per tab, so changes, an import or deleting the data
 * survive reloads. In the expert view unless `garden.view` says otherwise.
 */
export async function seedGuestGarden(page: Page, garden: Garden) {
  await page.addInitScript(
    ([key, version, data]) => {
      if (!sessionStorage.getItem('guest-garden-seeded')) {
        sessionStorage.setItem('guest-garden-seeded', '1');
        localStorage.setItem(key, JSON.stringify({ version, garden: data }));
      }
    },
    [GUEST_STORAGE_KEY, GUEST_STORAGE_VERSION, storedGarden(garden)] as const,
  );
}

/** Seeds data for whoever opens the page: a test user or the guest. */
export async function seedFor(page: Page, access: Access, garden: Garden) {
  if (access === 'guest') await seedGuestGarden(page, garden);
  else if (access !== 'public') await seedGarden(page, garden, USERS[access].email);
}

/** Seed plant IDs from packages/catalog-seed. */
export const PLANTS = {
  kale: '01M49THV00A6TVTS7JDM60G9YY', // Grünkohl, 30 weeks
  chard: '01M49THV00PAF8V0RQKEJ6T6FT', // Mangold, 20 weeks
  rosemary: '01M49THV0088BETVBD9HZY3BH3', // Rosmarin, perennial
  leek: '01M49THV00BS8T7Z8ZDSW03PXH', // Lauch, 22 weeks, 15 cm
  beetroot: '01M49THV007QZ49TY1XCYCQ54J', // Rote Bete, 20 weeks, 10 cm
  spinach: '01M49THV009C9ACEM9APGSMT4E', // Spinat, 8 weeks, 10 cm
  parsley: '01M49THV00W2T9ZJHHDX8H5YMY', // Petersilie, 30 weeks
  chives: '01M49THV00JTGP22ZW0RKZZT9K', // Schnittlauch, perennial
  thyme: '01M49THV00Y146B7QH3XHMRCBA', // Thymian, perennial
  lettuce: '01M49THV00RK9E9PC83NEE87CJ', // Kopfsalat, 25 cm, raised 3–4 weeks
  kohlrabi: '01M49THV007TNRTCQDEDDW9N6D', // Kohlrabi, raised 4–6 weeks
  tomato: '01M49THV00QS1SEJEM64991JH5', // Tomate, raised 7–13 weeks, frost sensitive
  pepper: '01M49THV00C3EM81MSEDXQCJ8S', // Paprika, raised 7–9 weeks, frost sensitive
  basil: '01M49THV0081S9TVW6N7P7AW3Q', // Basilikum, good neighbour of tomatoes
  carrot: '01M49THV0022SSWEDY081PHP6T', // Möhre, good neighbour of onions
  onion: '01M49THV006G34Z07ZJ8N4X0KS', // Zwiebel
} as const;

/** An own plant as the catalogue lists it; `extra` sets e.g. `publication` or `requestedAt`. */
export const ownPlant = (id: string, name: string, extra: Record<string, unknown> = {}) => ({
  id,
  name,
  category: 'GEMUESE',
  family: 'Korbblütler',
  feeder: 'SCHWACH',
  spacingInRowCm: 10,
  rowSpacingCm: 25,
  lifecycle: { type: 'ANNUAL', cultureWeeks: 20 },
  goodNeighbors: [],
  badNeighbors: [],
  color: '#c9a66b',
  icon: 'category-gemuese',
  source: 'OWN',
  overridden: false,
  publication: { status: 'PRIVATE' },
  ...extra,
});

/** Id and data of a pending publication request, for the admin pages. */
export const PENDING_ID = '01J9ZQ3W8D6V2K5M7N8P9R0P10';
export const pendingRequest = ownPlant(PENDING_ID, 'Eichblattsalat', {
  spacingInRowCm: 25,
  rowSpacingCm: 30,
  lifecycle: { type: 'ANNUAL', cultureWeeks: 9 },
  feeder: 'MITTEL',
  publication: { status: 'PENDING' },
  requestedAt: '2026-10-05',
});

export const bed = (id: string, name: string, widthCm: number, depthCm: number) => ({
  id,
  name,
  widthCm,
  depthCm,
  mainRowDirection: widthCm >= depthCm ? 'V' : 'H',
  soilRenewals: [],
});

export const planting = (
  id: string,
  bedId: string,
  plantId: string,
  extra: Record<string, unknown> = {},
) => ({
  id,
  bedId,
  plantId,
  origin: 'TRANSPLANT',
  kind: 'SINGLE',
  x: 0,
  y: 0,
  startDate: '2026-05-04',
  endDate: null,
  removedDate: null,
  ...extra,
});

/** A sowing batch; `extra` sets e.g. `stage`, `location` or `plannedTransplantDate`. */
export const sowing = (id: string, plantId: string, extra: Record<string, unknown> = {}) => ({
  id,
  plantId,
  sowDate: '2026-03-09',
  sownCount: 12,
  aliveCount: 10,
  stage: 'SOWN',
  ...extra,
});

export const EXAMPLE_BED_ID = '01J9ZQ3W8D6V2K5M7N8P9R0S1A';
export const exampleId = (n: number) => `01J9ZQ3W8D6V2K5M7N8P9R0T${String(n).padStart(2, '0')}`;

// 2 × 1 m with 8 plantings that are all in the bed on 7 October 2026 (fixed clock).
export const exampleGarden: Garden = {
  beds: [bed(EXAMPLE_BED_ID, 'Hochbeet Süd', 200, 100)],
  plantings: [
    planting(exampleId(1), EXAMPLE_BED_ID, PLANTS.chives, { x: 15, y: 15 }),
    planting(exampleId(2), EXAMPLE_BED_ID, PLANTS.thyme, { x: 15, y: 50 }),
    planting(exampleId(3), EXAMPLE_BED_ID, PLANTS.parsley, { x: 15, y: 85 }),
    planting(exampleId(4), EXAMPLE_BED_ID, PLANTS.kale, { x: 50, y: 50 }),
    planting(exampleId(5), EXAMPLE_BED_ID, PLANTS.chard, {
      kind: 'ROW',
      x: 90,
      y: 25,
      orientation: 'H',
      lengthCm: 30,
      startDate: '2026-06-01',
    }),
    planting(exampleId(6), EXAMPLE_BED_ID, PLANTS.leek, {
      kind: 'ROW',
      x: 85,
      y: 75,
      orientation: 'H',
      lengthCm: 45,
      startDate: '2026-06-15',
    }),
    planting(exampleId(7), EXAMPLE_BED_ID, PLANTS.beetroot, {
      kind: 'ROW',
      x: 160,
      y: 10,
      orientation: 'V',
      lengthCm: 80,
      startDate: '2026-08-03',
    }),
    planting(exampleId(8), EXAMPLE_BED_ID, PLANTS.spinach, {
      kind: 'ROW',
      x: 185,
      y: 10,
      orientation: 'V',
      lengthCm: 80,
      startDate: '2026-09-07',
    }),
  ],
};

export const sowingId = (n: number) => `01J9ZQ3W8D6V2K5M7N8P9R0SW${String(n)}`;

/**
 * The example bed with four batches on 7 October 2026: lettuce hardening off with a row of 3
 * planned into the bed, kohlrabi just sown, tomatoes done this spring and peppers last year.
 */
export const sowingsGarden: Garden = {
  beds: exampleGarden.beds,
  plantings: [
    ...exampleGarden.plantings,
    planting(exampleId(9), EXAMPLE_BED_ID, PLANTS.lettuce, {
      kind: 'ROW',
      x: 50,
      y: 85,
      orientation: 'H',
      lengthCm: 50,
      startDate: '2026-10-12',
      sowingId: sowingId(1),
    }),
  ],
  sowings: [
    sowing(sowingId(1), PLANTS.lettuce, {
      sowDate: '2026-09-14',
      sownCount: 24,
      aliveCount: 18,
      stage: 'HARDENING',
      location: 'Fensterbank Küche',
      plannedTransplantDate: '2026-10-12',
    }),
    sowing(sowingId(2), PLANTS.kohlrabi, {
      sowDate: '2026-10-05',
      sownCount: 12,
      aliveCount: 0,
      stage: 'SOWN',
      location: 'Gewächshaus',
      plannedTransplantDate: '2026-11-16',
    }),
    sowing(sowingId(3), PLANTS.tomato, {
      sowDate: '2026-03-09',
      sownCount: 12,
      aliveCount: 0,
      stage: 'DONE',
      notes: 'Zwei Pflanzen an die Nachbarn verschenkt.',
    }),
    sowing(sowingId(4), PLANTS.pepper, {
      sowDate: '2025-03-10',
      sownCount: 8,
      aliveCount: 0,
      stage: 'DONE',
    }),
  ],
};

export const PLAN_BED_ID = '01J9ZQ3W8D6V2K5M7N8P9R0S2A';
export const planId = (n: number) => `01J9ZQ3W8D6V2K5M7N8P9R0U${String(n).padStart(2, '0')}`;

/**
 * A bed planned for May 2027 without any batch: 4 tomatoes and 12 lettuces in two rows of 6,
 * all planted out in KW 20. The raising plan sows the tomatoes in KW 11, the lettuce in KW 16.
 */
export const sowingPlanGarden: Garden = {
  beds: [{ ...bed(PLAN_BED_ID, 'Beet Mai', 200, 120), mainRowDirection: 'H' }],
  plantings: [
    ...[
      { x: 30, y: 30 },
      { x: 90, y: 30 },
      { x: 150, y: 30 },
      { x: 170, y: 95 },
    ].map((at, i) =>
      planting(planId(i + 1), PLAN_BED_ID, PLANTS.tomato, { ...at, startDate: '2027-05-17' }),
    ),
    ...[70, 100].map((y, i) =>
      planting(planId(i + 5), PLAN_BED_ID, PLANTS.lettuce, {
        kind: 'ROW',
        orientation: 'H',
        lengthCm: 125,
        x: 15,
        y,
        startDate: '2027-05-17',
      }),
    ),
  ],
};

export const TASK_BED_ID = '01J9ZQ3W8D6V2K5M7N8P9R0S3A';
export const taskId = (n: number) => `01J9ZQ3W8D6V2K5M7N8P9R0V${String(n).padStart(2, '0')}`;
export const taskSowingId = (n: number) => `01J9ZQ3W8D6V2K5M7N8P9R0SX${String(n)}`;

/**
 * Tasks of the week on 7 October 2026 (KW 41): lettuce to sow, kohlrabi to sow since last
 * week, tomatoes to prick out, lettuce to harden off for a row of 3 going out in KW 42; in
 * the bed spinach to sow directly and a kale to buy this week.
 */
export const weeklyTasksGarden: Garden = {
  beds: [bed(TASK_BED_ID, 'Beet Herbst', 200, 100)],
  plantings: [
    planting(taskId(1), TASK_BED_ID, PLANTS.lettuce, {
      kind: 'ROW',
      orientation: 'H',
      lengthCm: 50,
      x: 20,
      y: 20,
      startDate: '2026-10-12',
      sowingId: taskSowingId(4),
    }),
    planting(taskId(2), TASK_BED_ID, PLANTS.spinach, {
      origin: 'DIRECT_SOW',
      kind: 'ROW',
      orientation: 'H',
      lengthCm: 60,
      x: 20,
      y: 60,
      startDate: '2026-10-05',
    }),
    planting(taskId(3), TASK_BED_ID, PLANTS.kale, { x: 150, y: 50, startDate: '2026-10-05' }),
  ],
  sowings: [
    sowing(taskSowingId(1), PLANTS.lettuce, {
      sowDate: '2026-10-05',
      aliveCount: 0,
      stage: 'PLANNED',
    }),
    sowing(taskSowingId(2), PLANTS.kohlrabi, {
      sowDate: '2026-09-28',
      sownCount: 8,
      aliveCount: 0,
      stage: 'PLANNED',
    }),
    sowing(taskSowingId(3), PLANTS.tomato, {
      sowDate: '2026-09-21',
      aliveCount: 8,
      stage: 'GERMINATED',
    }),
    sowing(taskSowingId(4), PLANTS.lettuce, { sowDate: '2026-09-14', stage: 'GERMINATED' }),
  ],
};
