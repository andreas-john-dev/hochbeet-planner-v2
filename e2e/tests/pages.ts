import type { Page } from '@playwright/test';
import { openDeleteAccountDialog } from './account-helpers';
import { askAssistant, requestSuggestions, showRememberedPreferences } from './assistant-helpers';
import {
  EXAMPLE_BED_ID,
  exampleGarden,
  type Garden,
  PENDING_ID,
  pendingRequest,
  sowingPlanGarden,
  sowingsGarden,
  weeklyTasksGarden,
} from './garden';

/**
 * Who opens a page: anyone signed out, any signed-in user, admins only, or a guest without
 * account (data in the browser, see apps/web/src/lib/local-api).
 */
export type Access = 'public' | 'user' | 'admin' | 'guest';

/** Languages of the app; German unless a page says otherwise. */
export type Language = 'de' | 'en';

/** All top-level pages. Add new pages here so tests and PR screenshots cover them. */
export interface AppPage {
  /** Stable id, used as screenshot file name. */
  id: string;
  path: string;
  /** Visible h1, used to wait until the page has rendered. */
  heading: string;
  access: Access;
  /** Label in the main navigation, for pages that have one. */
  navLabel?: string;
  /** Data of the signed-in user or guest, for pages that only show something with data. */
  seed?: Garden;
  /** Brings the page into the state to check, e.g. an open panel; runs after the heading shows. */
  setup?: (page: Page) => Promise<void>;
  /** Language of the page; without it German. English entries repeat a German page. */
  language?: Language;
}

/** Waits for the tasks of the week, which load after the page's heading. */
const showWeeklyTasks = (page: Page) =>
  page.getByRole('region', { name: 'Aufgaben' }).getByRole('listitem').first().waitFor();

export const appPages: readonly AppPage[] = [
  { id: 'anmelden', path: '/anmelden', heading: 'Anmelden', access: 'public' },
  { id: 'registrieren', path: '/registrieren', heading: 'Registrieren', access: 'public' },
  {
    id: 'passwort-vergessen',
    path: '/passwort-vergessen',
    heading: 'Passwort vergessen',
    access: 'public',
  },
  {
    id: 'beete',
    path: '/beete',
    heading: 'Meine Beete',
    access: 'user',
    navLabel: 'Beete',
    seed: exampleGarden,
  },
  {
    id: 'beet-editor',
    path: `/beete/${EXAMPLE_BED_ID}`,
    heading: 'Hochbeet Süd',
    access: 'user',
    seed: exampleGarden,
  },
  {
    // The simple view (T-75): the bed of this week without timeline, dates and raising.
    id: 'beete-einfach',
    path: '/beete',
    heading: 'Meine Beete',
    access: 'user',
    seed: { ...exampleGarden, view: 'SIMPLE' },
  },
  {
    id: 'beet-editor-einfach',
    path: `/beete/${EXAMPLE_BED_ID}`,
    heading: 'Hochbeet Süd',
    access: 'user',
    seed: { ...exampleGarden, view: 'SIMPLE' },
  },
  {
    // The editor with the Beet-Assistent open and one streamed answer (admins may use it).
    id: 'beet-editor-assistent',
    path: `/beete/${EXAMPLE_BED_ID}`,
    heading: 'Hochbeet Süd',
    access: 'admin',
    seed: exampleGarden,
    setup: askAssistant,
  },
  {
    // Checked planting suggestions of the assistant, drawn in the bed and listed in the chat.
    id: 'beet-editor-vorschlaege',
    path: `/beete/${EXAMPLE_BED_ID}`,
    heading: 'Hochbeet Süd',
    access: 'admin',
    seed: exampleGarden,
    setup: requestSuggestions,
  },
  {
    id: 'anzucht',
    path: '/anzucht',
    heading: 'Anzucht',
    access: 'user',
    navLabel: 'Anzucht',
    seed: sowingsGarden,
  },
  {
    // Tasks of the week from batches and a bed, one of them overdue.
    id: 'anzucht-aufgaben',
    path: '/anzucht',
    heading: 'Anzucht',
    access: 'user',
    seed: weeklyTasksGarden,
    setup: showWeeklyTasks,
  },
  {
    // The same tasks compact in the bed overview, with a link to the rest.
    id: 'beete-aufgaben',
    path: '/beete',
    heading: 'Meine Beete',
    access: 'user',
    seed: weeklyTasksGarden,
    setup: showWeeklyTasks,
  },
  {
    // The raising plan from the beds: tomatoes and lettuce for May 2027.
    id: 'anzucht-plan',
    path: '/anzucht',
    heading: 'Anzucht',
    access: 'user',
    seed: sowingPlanGarden,
    setup: async (page) => {
      await page.getByRole('button', { name: 'Anzuchtplan' }).click();
      await page
        .getByRole('dialog', { name: 'Anzuchtplan' })
        .getByRole('row', { name: /Tomate/ })
        .waitFor();
    },
  },
  {
    id: 'katalog',
    path: '/katalog',
    heading: 'Pflanzenkatalog',
    access: 'user',
    navLabel: 'Katalog',
  },
  {
    id: 'katalog-neu',
    path: '/katalog/neu',
    heading: 'Eigene Sorte anlegen',
    access: 'user',
  },
  {
    // Kopfsalat: raised or sown directly, so the sowing calendar shows all four rows.
    id: 'katalog-sorte',
    path: '/katalog/01M49THV00RK9E9PC83NEE87CJ',
    heading: 'Kopfsalat',
    access: 'user',
  },
  {
    // Tomate: raised and frost sensitive, planted out only after 15 May.
    id: 'katalog-sorte-vorkultur',
    path: '/katalog/01M49THV00QS1SEJEM64991JH5',
    heading: 'Tomate',
    access: 'user',
  },
  { id: 'profil', path: '/profil', heading: 'Profil', access: 'user', navLabel: 'Profil' },
  {
    id: 'profil-konto-loeschen',
    path: '/profil',
    heading: 'Profil',
    access: 'user',
    setup: openDeleteAccountDialog,
  },
  {
    // Admins may use the assistant: the profile lists what it remembers about them.
    id: 'profil-assistent',
    path: '/profil',
    heading: 'Profil',
    access: 'admin',
    setup: showRememberedPreferences,
  },
  {
    id: 'admin',
    path: '/admin',
    heading: 'Administration',
    access: 'admin',
    navLabel: 'Admin',
  },
  {
    id: 'admin-anfrage',
    path: `/admin/anfragen/${PENDING_ID}`,
    heading: 'Anfrage prüfen',
    access: 'admin',
    // The admin's own request: the queue lists requests of all users.
    seed: { beds: [], plantings: [], ownPlants: [pendingRequest] },
  },
  {
    id: 'admin-sorte-neu',
    path: '/admin/sorten/neu',
    heading: 'Globale Sorte anlegen',
    access: 'admin',
  },
  {
    id: 'admin-sorte',
    path: '/admin/sorten/01M49THV00RK9E9PC83NEE87CJ',
    heading: 'Globale Sorte bearbeiten',
    access: 'admin',
  },
  { id: 'dev-icons', path: '/dev/icons', heading: 'Icon-Galerie', access: 'public' },
  { id: 'datenschutz', path: '/datenschutz', heading: 'Datenschutzerklärung', access: 'public' },
  { id: 'impressum', path: '/impressum', heading: 'Impressum', access: 'public' },
  // English: one entry per translated area.
  { id: 'en-anmelden', path: '/anmelden', heading: 'Sign in', access: 'public', language: 'en' },
  {
    id: 'en-datenschutz',
    path: '/datenschutz',
    heading: 'Privacy policy',
    access: 'public',
    language: 'en',
  },
  {
    id: 'en-impressum',
    path: '/impressum',
    heading: 'Legal notice',
    access: 'public',
    language: 'en',
  },
  { id: 'en-profil', path: '/profil', heading: 'Profile', access: 'user', language: 'en' },
  {
    id: 'en-profil-konto-loeschen',
    path: '/profil',
    heading: 'Profile',
    access: 'user',
    language: 'en',
    setup: openDeleteAccountDialog,
  },
  {
    id: 'en-beete',
    path: '/beete',
    heading: 'My beds',
    access: 'user',
    seed: exampleGarden,
    language: 'en',
  },
  {
    id: 'en-beet-editor',
    path: `/beete/${EXAMPLE_BED_ID}`,
    heading: 'Hochbeet Süd',
    access: 'user',
    seed: exampleGarden,
    language: 'en',
  },
  {
    id: 'en-anzucht',
    path: '/anzucht',
    heading: 'Seedlings',
    access: 'user',
    seed: sowingsGarden,
    language: 'en',
  },
  {
    id: 'en-katalog',
    path: '/katalog',
    heading: 'Plant catalogue',
    access: 'user',
    language: 'en',
  },
  {
    id: 'en-katalog-sorte',
    path: '/katalog/01M49THV00RK9E9PC83NEE87CJ',
    heading: 'Lettuce',
    access: 'user',
    language: 'en',
  },
  { id: 'en-admin', path: '/admin', heading: 'Administration', access: 'admin', language: 'en' },
  // Guest mode: same pages, with the guest banner and the local API.
  {
    id: 'gast-beete',
    path: '/beete',
    heading: 'Meine Beete',
    access: 'guest',
    seed: exampleGarden,
  },
  {
    id: 'gast-beet-editor',
    path: `/beete/${EXAMPLE_BED_ID}`,
    heading: 'Hochbeet Süd',
    access: 'guest',
    seed: exampleGarden,
  },
  {
    id: 'gast-anzucht',
    path: '/anzucht',
    heading: 'Anzucht',
    access: 'guest',
    seed: sowingsGarden,
  },
  { id: 'gast-katalog', path: '/katalog', heading: 'Pflanzenkatalog', access: 'guest' },
];

/**
 * Pages that need an account, once per path (states such as the open assistant share their
 * page's path); signed out they redirect to the sign-in page.
 */
export const protectedPages = [
  ...new Map(
    appPages
      .filter((p) => (p.access === 'user' || p.access === 'admin') && !p.language)
      .map((p) => [p.path, p]),
  ).values(),
];
