import type {
  Bed,
  BedWithPlantingsResponse,
  ListBedsResponse,
  ListPlantsResponse,
  ListSowingsResponse,
} from '@hochbeet/contracts';
import { beforeEach, describe, expect, it } from 'vitest';
import { ASSISTANT_PATH } from '@/lib/assistant';
import { createMockFetch } from './fetch';
import { ASSISTANT_QUOTA_KEY, MOCK_FAILURES_KEY, MockStore } from './store';

const auth = (email: string) => ({ Authorization: `Bearer mock-id-token.${email}` });
const json = { 'Content-Type': 'application/json' };
const bedFields = (name: string) => ({
  name,
  widthCm: 200,
  depthCm: 100,
  mainRowDirection: 'V',
  soilRenewals: [],
});

describe('mock API', () => {
  let fetchFn: typeof fetch;
  const createBed = async (email: string, name: string) => {
    const response = await fetchFn('/api/garden/beds', {
      method: 'POST',
      headers: { ...auth(email), ...json },
      body: JSON.stringify(bedFields(name)),
    });
    expect(response.status).toBe(201);
    return (await response.json()) as Bed;
  };
  const listBeds = async (email: string) =>
    (
      (await (
        await fetchFn('/api/garden/beds', { headers: auth(email) })
      ).json()) as ListBedsResponse
    ).beds;

  const plantsOf = async (email: string) =>
    (
      (await (
        await fetchFn('/api/catalog/plants', { headers: auth(email) })
      ).json()) as ListPlantsResponse
    ).plants;

  beforeEach(() => {
    localStorage.clear();
    fetchFn = createMockFetch(new MockStore(localStorage));
  });

  it('deletes what the assistant stores about an enabled account', async () => {
    const store = new MockStore(localStorage);
    fetchFn = createMockFetch(store);
    const admin = 'admin@example.com';
    store.remember(admin, { id: 'm-1', text: 'Ich mag keinen Fenchel.' });
    store.takeAssistantQuestion(admin, '2026-10-07', 20);
    const ask = (email: string, body: unknown) =>
      fetchFn(ASSISTANT_PATH, {
        method: 'POST',
        headers: { Authorization: `Bearer mock-id-token.${email}|admins`, ...json },
        body: JSON.stringify(body),
      });

    const response = await ask(admin, { account: 'delete' });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ memories: 1, events: 0, quotaDays: 1 });
    expect(store.readMemories(admin)).toEqual([]);
    expect(localStorage.getItem(ASSISTANT_QUOTA_KEY)).toBe('{}');
    const refused = await fetchFn(ASSISTANT_PATH, {
      method: 'POST',
      headers: { ...auth('test@example.com'), ...json },
      body: JSON.stringify({ account: 'delete' }),
    });
    expect(refused.status).toBe(403);
  });

  it('forgets the import records of the deleted part of an account', async () => {
    const store = new MockStore(localStorage);
    fetchFn = createMockFetch(store);
    const user = 'test@example.com';
    const send = (method: string, path: string, body?: unknown) =>
      fetchFn(path, {
        method,
        headers: { ...auth(user), ...json },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    const importId = '01J9ZQ3W8D6V2K5M7N8P9R0XYZ';
    expect(
      (await send('POST', '/api/catalog/import', { importId, ownPlants: [], overrides: [] }))
        .status,
    ).toBe(200);
    expect(
      (await send('POST', '/api/garden/import', { importId, beds: [], plantings: [] })).status,
    ).toBe(200);
    expect(store.readImport(`${user}|garden|${importId}`)).toBeDefined();

    expect((await send('DELETE', '/api/garden/account')).status).toBe(204);
    expect(store.readImport(`${user}|garden|${importId}`)).toBeUndefined();
    // The catalog's part goes with the catalog step only.
    expect(store.readImport(`${user}|catalog|${importId}`)).toBeDefined();

    expect((await send('DELETE', '/api/catalog/account')).status).toBe(204);
    expect(store.readImport(`${user}|catalog|${importId}`)).toBeUndefined();
  });

  it('fails a request once when Playwright asks for it', async () => {
    localStorage.setItem(MOCK_FAILURES_KEY, JSON.stringify(['DELETE /api/garden/account']));
    const remove = () =>
      fetchFn('/api/garden/account', { method: 'DELETE', headers: auth('test@example.com') });
    const failed = await remove();
    expect(failed.status).toBe(500);
    expect(await failed.json()).toEqual({
      message: 'Da ist etwas schiefgegangen. Bitte versuche es später erneut.',
    });
    expect((await remove()).status).toBe(204);
  });

  it('answers 401 without token, like the services', async () => {
    const response = await fetchFn('/api/garden/beds');
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ message: 'Bitte melde dich an.' });
    const english = await fetchFn('/api/garden/beds', { headers: { 'Accept-Language': 'en' } });
    expect(await english.json()).toEqual({ message: 'Please sign in.' });
  });

  it('serves the global catalogue without token, like the public catalog route', async () => {
    const response = await fetchFn('/api/catalog/public/plants');
    expect(response.status).toBe(200);
    const { plants } = (await response.json()) as { plants: Record<string, unknown>[] };
    expect(plants).toHaveLength(56);
    expect(plants[0]).not.toHaveProperty('source');
    expect((await fetchFn('/api/catalog/public/plants', { method: 'POST' })).status).toBe(404);
  });

  it('keeps beds per user, sorted by name', async () => {
    await createBed('a@example.com', 'Zweites');
    await createBed('a@example.com', 'Erstes');
    expect((await listBeds('a@example.com')).map((b) => b.name)).toEqual(['Erstes', 'Zweites']);
    expect(await listBeds('b@example.com')).toEqual([]);
  });

  it('validates with the contract schemas and German messages', async () => {
    const response = await fetchFn('/api/garden/beds', {
      method: 'POST',
      headers: { ...auth('a@example.com'), ...json },
      body: JSON.stringify({ ...bedFields('X'), widthCm: 203 }),
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      message: 'Bitte prüfe deine Eingaben.',
      issues: [{ path: 'widthCm', message: 'Muss ein Vielfaches von 5 cm sein.' }],
    });
  });

  it('answers in English with Accept-Language: en, like the services', async () => {
    const headers = { ...auth('a@example.com'), ...json, 'Accept-Language': 'en' };
    const response = await fetchFn('/api/garden/beds', {
      method: 'POST',
      headers,
      body: JSON.stringify({ ...bedFields(' '), widthCm: 203 }),
    });
    expect(await response.json()).toEqual({
      message: 'Please check your entries.',
      issues: [
        { path: 'name', message: 'Please enter a name.' },
        { path: 'widthCm', message: 'Must be a multiple of 5 cm.' },
      ],
    });
    const missing = await fetchFn('/api/catalog/plants/01J9ZQ3W8D6V2K5M7N8P9R0S1T/publication', {
      method: 'POST',
      headers,
    });
    expect(missing.status).toBe(404);
    expect(await missing.json()).toEqual({ message: 'This plant does not exist.' });
  });

  it('renames a bed and deletes it with its plantings', async () => {
    const bed = await createBed('a@example.com', 'Alt');
    await fetchFn(`/api/garden/beds/${bed.id}/plantings`, {
      method: 'POST',
      headers: { ...auth('a@example.com'), ...json },
      body: JSON.stringify({
        kind: 'SINGLE',
        plantId: '01M49THV00SZ6Q8R32BYJM5P2S',
        x: 20,
        y: 20,
        startDate: '2026-05-04',
        endDate: null,
        removedDate: null,
      }),
    });
    const renamed = await fetchFn(`/api/garden/beds/${bed.id}`, {
      method: 'PUT',
      headers: { ...auth('a@example.com'), ...json },
      body: JSON.stringify(bedFields('Neu')),
    });
    expect(await renamed.json()).toMatchObject({ id: bed.id, name: 'Neu' });
    const details = (await (
      await fetchFn(`/api/garden/beds/${bed.id}`, { headers: auth('a@example.com') })
    ).json()) as BedWithPlantingsResponse;
    expect(details.plantings).toHaveLength(1);

    const deleted = await fetchFn(`/api/garden/beds/${bed.id}`, {
      method: 'DELETE',
      headers: auth('a@example.com'),
    });
    expect(deleted.status).toBe(204);
    expect(await listBeds('a@example.com')).toEqual([]);
    expect(new MockStore(localStorage).read('a@example.com').plantings).toEqual([]);
  });

  it('imports guest batches with new ids, once per import, and points plantings to them', async () => {
    const GUEST_BED = '01J9ZQ3W8D6V2K5M7N8P9R0BED';
    const SOWING = '01J9ZQ3W8D6V2K5M7N8P9R0SW1';
    const sowing = {
      id: SOWING,
      plantId: '01M49THV00SZ6Q8R32BYJM5P2S',
      sowDate: '2026-03-09',
      sownCount: 10,
      aliveCount: 8,
      stage: 'HARDENING',
    };
    const guestPlanting = (id: string, sowingId: string) => ({
      id,
      bedId: GUEST_BED,
      kind: 'SINGLE',
      plantId: sowing.plantId,
      origin: 'TRANSPLANT',
      sowingId,
      x: 20,
      y: 20,
      startDate: '2026-05-04',
      endDate: null,
      removedDate: null,
    });
    const body = JSON.stringify({
      importId: '01J9ZQ3W8D6V2K5M7N8P9R0MP1',
      beds: [{ ...bedFields('Gastbeet'), id: GUEST_BED }],
      plantings: [
        guestPlanting('01J9ZQ3W8D6V2K5M7N8P9R0PA1', SOWING),
        // Its batch was deleted in the browser.
        guestPlanting('01J9ZQ3W8D6V2K5M7N8P9R0PA2', '01J9ZQ3W8D6V2K5M7N8P9R0SW2'),
      ],
      sowings: [sowing],
    });
    const post = () =>
      fetchFn('/api/garden/import', {
        method: 'POST',
        headers: { ...auth('a@example.com'), ...json },
        body,
      });
    expect((await post()).status).toBe(200);
    expect((await post()).status).toBe(200);

    const { sowings } = (await (
      await fetchFn('/api/garden/sowings', { headers: auth('a@example.com') })
    ).json()) as ListSowingsResponse;
    expect(sowings).toHaveLength(1);
    const [imported] = sowings;
    expect(imported?.sowing).toMatchObject({ plantId: sowing.plantId, aliveCount: 8 });
    expect(imported?.sowing.id).not.toBe(SOWING);
    expect(imported?.plantings).toHaveLength(1);
    const { plantings } = new MockStore(localStorage).read('a@example.com');
    expect(plantings.map((p) => p.sowingId)).toEqual([imported?.sowing.id, undefined]);
  });

  it('serves the start catalogue', async () => {
    const response = await fetchFn('/api/catalog/plants', { headers: auth('a@example.com') });
    const { plants } = (await response.json()) as { plants: unknown[] };
    expect(plants).toHaveLength(56);
  });

  it('applies and resets personal adjustments per user', async () => {
    const lettuce = '01M49THV00RK9E9PC83NEE87CJ'; // Kopfsalat, 25 cm

    const saved = await fetchFn(`/api/catalog/plants/${lettuce}/override`, {
      method: 'PUT',
      headers: { ...auth('a@example.com'), ...json },
      body: JSON.stringify({ spacingInRowCm: 40 }),
    });
    expect(saved.status).toBe(200);
    expect(await saved.json()).toMatchObject({
      spacingInRowCm: 40,
      overridden: true,
      global: { spacingInRowCm: 25 },
    });
    expect((await plantsOf('a@example.com')).find((p) => p.id === lettuce)).toMatchObject({
      spacingInRowCm: 40,
      overridden: true,
    });
    expect((await plantsOf('b@example.com')).find((p) => p.id === lettuce)).toMatchObject({
      spacingInRowCm: 25,
      overridden: false,
    });

    const reset = await fetchFn(`/api/catalog/plants/${lettuce}/override`, {
      method: 'DELETE',
      headers: auth('a@example.com'),
    });
    expect(reset.status).toBe(204);
    const plant = (await plantsOf('a@example.com')).find((p) => p.id === lettuce);
    expect(plant).toMatchObject({ spacingInRowCm: 25, overridden: false });
    expect(plant?.global).toBeUndefined();
  });

  it('creates own plants, checks neighbours and asks for publication', async () => {
    const email = 'a@example.com';
    const onion = '01M49THV006G34Z07ZJ8N4X0KS';
    const fields = {
      name: 'Haferwurzel',
      category: 'GEMUESE',
      family: 'Korbblütler',
      feeder: 'SCHWACH',
      spacingInRowCm: 10,
      rowSpacingCm: 25,
      lifecycle: { type: 'ANNUAL', cultureWeeks: 20 },
      goodNeighbors: [] as string[],
      badNeighbors: [] as string[],
      color: '#c9a66b',
      icon: 'category-gemuese',
    };
    const send = (path: string, method: string, body?: unknown) =>
      fetchFn(path, {
        method,
        headers: { ...auth(email), ...json },
        body: body === undefined ? undefined : JSON.stringify(body),
      });

    const unknown = await send('/api/catalog/plants', 'POST', {
      ...fields,
      goodNeighbors: ['01J9ZQ3W8D6V2K5M7N8P9R0XXX'],
    });
    expect(unknown.status).toBe(400);

    const created = (await (await send('/api/catalog/plants', 'POST', fields)).json()) as {
      id: string;
    };
    const own = await send('/api/catalog/plants', 'POST', {
      ...fields,
      name: 'Zweite',
      goodNeighbors: [created.id],
    });
    expect(own.status).toBe(201);
    const second = (await own.json()) as { id: string };
    // Publication needs global neighbours only.
    expect((await send(`/api/catalog/plants/${second.id}/publication`, 'POST')).status).toBe(400);

    await send(`/api/catalog/plants/${created.id}`, 'PUT', { ...fields, goodNeighbors: [onion] });
    const requested = await send(`/api/catalog/plants/${created.id}/publication`, 'POST');
    expect(await requested.json()).toMatchObject({
      source: 'OWN',
      goodNeighbors: [onion],
      publication: { status: 'PENDING' },
    });

    await send(`/api/catalog/plants/${second.id}`, 'DELETE');
    const names = (await plantsOf(email)).filter((p) => p.source === 'OWN').map((p) => p.name);
    expect(names).toEqual(['Haferwurzel']);
    expect(await plantsOf('b@example.com')).toHaveLength(56);
  });

  it('lets admins approve, reject and maintain global plants', async () => {
    const admin = { Authorization: 'Bearer mock-id-token.admin@example.com|admins' };
    const call = (path: string, method: string, headers: Record<string, string>, body?: unknown) =>
      fetchFn(path, {
        method,
        headers: { ...headers, ...json },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    const fields = {
      name: 'Haferwurzel',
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
    };
    const create = async (name: string) => {
      const response = await call('/api/catalog/plants', 'POST', auth('a@example.com'), {
        ...fields,
        name,
      });
      const { id } = (await response.json()) as { id: string };
      await call(`/api/catalog/plants/${id}/publication`, 'POST', auth('a@example.com'));
      return id;
    };
    const approved = await create('Haferwurzel');
    const rejected = await create('Zuckerhut');

    // Not for normal users.
    const forbidden = await call('/api/catalog/admin/publications', 'GET', auth('a@example.com'));
    expect(forbidden.status).toBe(403);

    const queue = (await (await call('/api/catalog/admin/publications', 'GET', admin)).json()) as {
      requests: { plant: { id: string }; requestedBy: string }[];
    };
    expect(queue.requests.map((r) => [r.plant.id, r.requestedBy])).toEqual([
      [approved, 'a@example.com'],
      [rejected, 'a@example.com'],
    ]);

    await call(`/api/catalog/admin/publications/${approved}/approve`, 'POST', admin, {
      corrections: { rowSpacingCm: 30 },
    });
    await call(`/api/catalog/admin/publications/${rejected}/reject`, 'POST', admin, {
      comment: 'Gibt es schon als Endivie.',
    });

    // The approved plant is global now, with the same id, for everyone.
    const other = (await plantsOf('b@example.com')).find((p) => p.id === approved);
    expect(other).toMatchObject({ source: 'GLOBAL', rowSpacingCm: 30 });
    const own = (await plantsOf('a@example.com')).filter((p) => p.source === 'OWN');
    expect(own).toEqual([
      expect.objectContaining({
        id: rejected,
        publication: { status: 'PRIVATE', rejectionComment: 'Gibt es schon als Endivie.' },
      }),
    ]);

    const global = await call('/api/catalog/admin/plants', 'POST', admin, {
      ...fields,
      name: 'Yacón',
    });
    expect(global.status).toBe(201);
    const { id } = (await global.json()) as { id: string };
    await call(`/api/catalog/admin/plants/${id}`, 'PUT', admin, { ...fields, name: 'Yacon' });
    expect((await plantsOf('b@example.com')).find((p) => p.id === id)?.name).toBe('Yacon');
  });
});
