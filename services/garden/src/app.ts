import {
  type Bed,
  type BedWithPlantingsResponse,
  DEFAULT_GARDEN_SETTINGS,
  DEFAULT_GARDEN_VIEW,
  type ErrorKey,
  type GardenSettings,
  ImportGardenRequestSchema,
  type ListBedsResponse,
  type Planting,
  type ListSowingsResponse,
  SaveBedRequestSchema,
  SaveGardenSettingsRequestSchema,
  SavePlantingRequestSchema,
  SaveSowingRequestSchema,
  type SowingBatch,
} from '@hochbeet/contracts';
import { createServiceApp, type Logger, NotFoundError, parseBody } from '@hochbeet/service-kit';
import { ulid } from 'ulid';
import { importGarden } from './garden/import';
import type { GardenRepository } from './garden/repository';

export type GardenStore = Pick<
  GardenRepository,
  | 'listBeds'
  | 'getBedWithPlantings'
  | 'createBed'
  | 'replaceBed'
  | 'deleteBed'
  | 'bedExists'
  | 'putPlanting'
  | 'deletePlanting'
  | 'getImport'
  | 'putImport'
  | 'putImported'
  | 'getSettings'
  | 'putSettings'
  | 'createSettings'
  | 'listSowings'
  | 'putSowing'
  | 'deleteSowing'
  | 'deleteUserData'
>;

export interface AppDeps {
  store: GardenStore;
  logger: Logger;
  newId?: () => string;
}

/** API routes are served under /api/garden: CloudFront forwards the full path. */
export const BASE_PATH = '/api/garden';

const BED_NOT_FOUND = 'bedNotFound' satisfies ErrorKey;
const PLANTING_NOT_FOUND = 'plantingNotFound' satisfies ErrorKey;
const SOWING_NOT_FOUND = 'sowingNotFound' satisfies ErrorKey;

const byName = (a: Bed, b: Bed) => a.name.localeCompare(b.name, 'de') || a.id.localeCompare(b.id);

export function createApp({ store, logger, newId = () => ulid() }: AppDeps) {
  const app = createServiceApp(BASE_PATH, logger);

  app.get('/beds', async (c) => {
    const body: ListBedsResponse = { beds: (await store.listBeds(c.get('user').id)).sort(byName) };
    return c.json(body);
  });

  app.post('/beds', async (c) => {
    const fields = await parseBody(c, SaveBedRequestSchema);
    const bed: Bed = { ...fields, id: newId() };
    await store.createBed(c.get('user').id, bed);
    return c.json(bed, 201);
  });

  app.get('/beds/:bedId', async (c) => {
    const found = await store.getBedWithPlantings(c.get('user').id, c.req.param('bedId'));
    if (!found) throw new NotFoundError(BED_NOT_FOUND);
    const body: BedWithPlantingsResponse = found;
    return c.json(body);
  });

  // Shrinking a bed keeps plantings outside; the rules report them as "Beetrand".
  app.put('/beds/:bedId', async (c) => {
    const fields = await parseBody(c, SaveBedRequestSchema);
    const bed: Bed = { ...fields, id: c.req.param('bedId') };
    if (!(await store.replaceBed(c.get('user').id, bed))) throw new NotFoundError(BED_NOT_FOUND);
    return c.json(bed);
  });

  app.delete('/beds/:bedId', async (c) => {
    if (!(await store.deleteBed(c.get('user').id, c.req.param('bedId')))) {
      throw new NotFoundError(BED_NOT_FOUND);
    }
    return c.body(null, 204);
  });

  // Plantings. The API checks only the structure (contract schema); rule findings such as
  // "outside the bed" are computed by the client and never block saving.
  app.post('/beds/:bedId/plantings', async (c) => {
    const fields = await parseBody(c, SavePlantingRequestSchema);
    const userId = c.get('user').id;
    const bedId = c.req.param('bedId');
    if (!(await store.bedExists(userId, bedId))) throw new NotFoundError(BED_NOT_FOUND);
    const planting: Planting = { ...fields, id: newId(), bedId };
    await store.putPlanting(userId, planting, 'create');
    return c.json(planting, 201);
  });

  app.put('/beds/:bedId/plantings/:id', async (c) => {
    const fields = await parseBody(c, SavePlantingRequestSchema);
    const planting: Planting = { ...fields, id: c.req.param('id'), bedId: c.req.param('bedId') };
    if (!(await store.putPlanting(c.get('user').id, planting, 'replace'))) {
      throw new NotFoundError(PLANTING_NOT_FOUND);
    }
    return c.json(planting);
  });

  app.delete('/beds/:bedId/plantings/:id', async (c) => {
    const deleted = await store.deletePlanting(
      c.get('user').id,
      c.req.param('bedId'),
      c.req.param('id'),
    );
    if (!deleted) throw new NotFoundError(PLANTING_NOT_FOUND);
    return c.body(null, 204);
  });

  // Sowing batches. Like plantings, only the structure is checked: the plant is not looked
  // up, and plantings may keep the id of a deleted batch, which then counts as none.
  app.get('/sowings', async (c) => {
    const sowings = await store.listSowings(c.get('user').id);
    const body: ListSowingsResponse = {
      sowings: sowings.sort(
        (a, b) =>
          a.sowing.sowDate.localeCompare(b.sowing.sowDate) ||
          a.sowing.id.localeCompare(b.sowing.id),
      ),
    };
    return c.json(body);
  });

  app.post('/sowings', async (c) => {
    const fields = await parseBody(c, SaveSowingRequestSchema);
    const sowing: SowingBatch = { ...fields, id: newId() };
    await store.putSowing(c.get('user').id, sowing, 'create');
    return c.json(sowing, 201);
  });

  app.put('/sowings/:id', async (c) => {
    const fields = await parseBody(c, SaveSowingRequestSchema);
    const sowing: SowingBatch = { ...fields, id: c.req.param('id') };
    if (!(await store.putSowing(c.get('user').id, sowing, 'replace'))) {
      throw new NotFoundError(SOWING_NOT_FOUND);
    }
    return c.json(sowing);
  });

  app.delete('/sowings/:id', async (c) => {
    if (!(await store.deleteSowing(c.get('user').id, c.req.param('id')))) {
      throw new NotFoundError(SOWING_NOT_FOUND);
    }
    return c.body(null, 204);
  });

  // Settings for all beds; without a saved item the defaults apply.
  app.get('/settings', async (c) => {
    const body: GardenSettings =
      (await store.getSettings(c.get('user').id)) ?? DEFAULT_GARDEN_SETTINGS;
    return c.json(body);
  });

  // Without `view` (app versions before T-73) the saved view stays.
  app.put('/settings', async (c) => {
    const userId = c.get('user').id;
    const { view, ...rest } = await parseBody(c, SaveGardenSettingsRequestSchema);
    const settings: GardenSettings = {
      ...rest,
      view: view ?? (await store.getSettings(userId))?.view ?? DEFAULT_GARDEN_VIEW,
    };
    await store.putSettings(userId, settings);
    return c.json(settings);
  });

  // A guest's beds, plantings and sowing batches after sign-in; idempotent per importId.
  app.post('/import', async (c) => {
    const request = await parseBody(c, ImportGardenRequestSchema);
    return c.json(await importGarden(store, c.get('user').id, request, newId));
  });

  // Account deletion (T-84): all of the caller's garden data; 204 also when there is none,
  // so the app can simply repeat it after a failed step.
  app.delete('/account', async (c) => {
    const items = await store.deleteUserData(c.get('user').id);
    c.get('logger').info('account data deleted', { items });
    return c.body(null, 204);
  });

  return app;
}
