import {
  type Bed,
  type BedWithPlantingsResponse,
  type CatalogPlant,
  DEFAULT_GARDEN_SETTINGS,
  type GardenSettings,
  type ListBedsResponse,
  type ListPlantsResponse,
  type ListSowingsResponse,
  type Plant,
  type Planting,
  type PlantFields,
  type PlantOverride,
  SaveBedRequestSchema,
  SaveGardenSettingsRequestSchema,
  SaveOverrideRequestSchema,
  SavePlantingRequestSchema,
  SavePlantRequestSchema,
  SaveSowingRequestSchema,
  type SowingBatch,
  type SowingPlanting,
  messageKey,
} from '@hochbeet/contracts';
import { ulid } from 'ulid';
import { error, json, noContent, parseJson, route, type Route } from './router';
import type { GardenRepository, LocalGarden, OwnPlant } from './store';

export interface LocalApiOptions {
  repo: GardenRepository;
  /** The global catalogue the user's adjustments and own plants build on. */
  globals: () => readonly Plant[] | Promise<readonly Plant[]>;
  newId?: () => string;
  /** Called after a part of the account was deleted; the mock forgets its import records. */
  onAccountDeleted?: (service: 'garden' | 'catalog') => void;
}

const byName = (a: Bed, b: Bed) => a.name.localeCompare(b.name, 'de') || a.id.localeCompare(b.id);
const BED_NOT_FOUND = 'bedNotFound';
const PLANTING_NOT_FOUND = 'plantingNotFound';
const SOWING_NOT_FOUND = 'sowingNotFound';

/** The fields of a planting a batch lists, like the garden service. */
const sowingPlanting = (planting: Planting): SowingPlanting => {
  const { id, bedId, startDate } = planting;
  return planting.kind === 'ROW'
    ? { id, bedId, startDate, kind: 'ROW', lengthCm: planting.lengthCm }
    : { id, bedId, startDate, kind: 'SINGLE' };
};

const bySowDate = (a: SowingBatch, b: SowingBatch) =>
  a.sowDate.localeCompare(b.sowDate) || a.id.localeCompare(b.id);
export const PLANT_NOT_FOUND = 'plantNotFound';
export const GLOBAL_NEIGHBORS_ONLY = messageKey('neighborGlobalOnly');

/** A global plant as the user sees it, like the catalog service's effective catalogue. */
export function effective(plant: Plant, override: PlantOverride | undefined): CatalogPlant {
  if (!override) return { ...plant, source: 'GLOBAL', overridden: false };
  const { id: _id, ...global } = plant;
  return { ...plant, ...override, id: plant.id, source: 'GLOBAL', overridden: true, global };
}

/** Like the catalog service: neighbours must be known plants and never the plant itself. */
export function neighborIssues(
  fields: PlantFields,
  selfId: string,
  known: Set<string>,
  unknown: string,
) {
  return (['goodNeighbors', 'badNeighbors'] as const).flatMap((list) =>
    fields[list].flatMap((neighborId, index) => {
      const path = `${list}.${String(index)}`;
      if (neighborId === selfId) return [{ path, message: messageKey('neighborSelf') }];
      return known.has(neighborId) ? [] : [{ path, message: unknown }];
    }),
  );
}

export const idsOf = (plants: readonly Plant[]) => new Set(plants.map((p) => p.id));
const ownKnown = (globals: readonly Plant[], garden: LocalGarden) =>
  new Set([
    ...idsOf(globals),
    ...(garden.ownPlants ?? []).filter((p) => !p.archived).map((p) => p.id),
  ]);

/** An own plant as the catalogue lists it, without the archive flag. */
export const listed = ({ archived: _archived, ...plant }: OwnPlant): CatalogPlant => plant;

/**
 * The garden service and the user's part of the catalog service, answered from one user's
 * data: same routes, contract schemas and error format as the services. Used for guests and,
 * per test user, by the mock API of the dev server.
 */
export function localRoutes({
  repo,
  globals,
  newId = () => ulid(),
  onAccountDeleted,
}: LocalApiOptions): Route[] {
  const saveOwn = (garden: LocalGarden, plant: OwnPlant) => {
    repo.write({
      ...garden,
      ownPlants: (garden.ownPlants ?? []).map((p) => (p.id === plant.id ? plant : p)),
    });
  };

  return [
    route('GET', '/api/catalog/plants', async () => {
      const garden = repo.read();
      const overrides = garden.overrides ?? {};
      const own = (garden.ownPlants ?? [])
        .filter((p) => !p.archived && p.publication?.status !== 'PUBLISHED')
        .map(listed);
      return json<ListPlantsResponse>({
        plants: [
          ...(await globals()).map((plant) => effective(plant, overrides[plant.id])),
          ...own,
        ].sort((a, b) => a.name.localeCompare(b.name, 'de')),
      });
    }),

    route('POST', '/api/catalog/plants', async ({ request }) => {
      const parsed = await parseJson(request, SavePlantRequestSchema);
      if (parsed.response) return parsed.response;
      const garden = repo.read();
      const id = newId();
      const issues = neighborIssues(
        parsed.data,
        id,
        ownKnown(await globals(), garden),
        messageKey('neighborUnknown'),
      );
      if (issues.length > 0) return error('checkNeighbors', 400, issues);
      const plant: CatalogPlant = {
        ...parsed.data,
        id,
        source: 'OWN',
        overridden: false,
        publication: { status: 'PRIVATE' },
      };
      repo.write({ ...garden, ownPlants: [...(garden.ownPlants ?? []), plant] });
      return json(plant, 201);
    }),

    route('PUT', '/api/catalog/plants/:id', async ({ request, params }) => {
      const parsed = await parseJson(request, SavePlantRequestSchema);
      if (parsed.response) return parsed.response;
      const garden = repo.read();
      const existing = garden.ownPlants?.find((p) => p.id === params.id && !p.archived);
      if (!existing) return error(PLANT_NOT_FOUND, 404);
      const issues = neighborIssues(
        parsed.data,
        existing.id,
        ownKnown(await globals(), garden),
        messageKey('neighborUnknown'),
      );
      if (issues.length > 0) return error('checkNeighbors', 400, issues);
      // Publication state is not part of the fields; it changes only through the workflow.
      // The fields replace the old ones, so optional fields left out are removed.
      const { source, overridden, publication, archived, requestedAt } = existing;
      const plant: OwnPlant = {
        ...parsed.data,
        id: existing.id,
        source,
        overridden,
        ...(publication === undefined ? {} : { publication }),
        ...(archived === undefined ? {} : { archived }),
        ...(requestedAt === undefined ? {} : { requestedAt }),
      };
      saveOwn(garden, plant);
      return json<CatalogPlant>(listed(plant));
    }),

    route('DELETE', '/api/catalog/plants/:id', ({ params }) => {
      const garden = repo.read();
      const existing = garden.ownPlants?.find((p) => p.id === params.id);
      if (!existing) return error(PLANT_NOT_FOUND, 404);
      saveOwn(garden, { ...existing, archived: true });
      return noContent();
    }),

    route('PUT', '/api/catalog/plants/:id/override', async ({ request, params }) => {
      const plant = (await globals()).find((p) => p.id === params.id);
      if (!plant) return error(PLANT_NOT_FOUND, 404);
      const parsed = await parseJson(request, SaveOverrideRequestSchema);
      if (parsed.response) return parsed.response;
      const garden = repo.read();
      repo.write({ ...garden, overrides: { ...garden.overrides, [plant.id]: parsed.data } });
      return json<CatalogPlant>(effective(plant, parsed.data));
    }),

    route('DELETE', '/api/catalog/plants/:id/override', async ({ params }) => {
      const plant = (await globals()).find((p) => p.id === params.id);
      if (!plant) return error(PLANT_NOT_FOUND, 404);
      const garden = repo.read();
      const { [plant.id]: _removed, ...overrides } = garden.overrides ?? {};
      repo.write({ ...garden, overrides });
      return noContent();
    }),

    // Account deletion (T-84), like the services: each deletes only its own part; 204 always.
    route('DELETE', '/api/catalog/account', () => {
      repo.write({ ...repo.read(), ownPlants: [], overrides: {} });
      onAccountDeleted?.('catalog');
      return noContent();
    }),

    route('DELETE', '/api/garden/account', () => {
      const {
        beds: _beds,
        plantings: _plantings,
        sowings: _sowings,
        settings: _settings,
        ...rest
      } = repo.read();
      repo.write({ ...rest, beds: [], plantings: [] });
      onAccountDeleted?.('garden');
      return noContent();
    }),

    route('GET', '/api/garden/settings', () =>
      json<GardenSettings>(repo.read().settings ?? DEFAULT_GARDEN_SETTINGS),
    ),

    // Like the garden service: without `view` the saved one stays.
    route('PUT', '/api/garden/settings', async ({ request }) => {
      const parsed = await parseJson(request, SaveGardenSettingsRequestSchema);
      if (parsed.response) return parsed.response;
      const garden = repo.read();
      const settings: GardenSettings = {
        ...parsed.data,
        view: parsed.data.view ?? garden.settings?.view ?? DEFAULT_GARDEN_SETTINGS.view,
      };
      repo.write({ ...garden, settings });
      return json<GardenSettings>(settings);
    }),

    // Sowing batches; like the garden service, plantings keep the id of a deleted batch.
    route('GET', '/api/garden/sowings', () => {
      const garden = repo.read();
      return json<ListSowingsResponse>({
        sowings: [...(garden.sowings ?? [])].sort(bySowDate).map((sowing) => ({
          sowing,
          plantings: garden.plantings.filter((p) => p.sowingId === sowing.id).map(sowingPlanting),
        })),
      });
    }),

    route('POST', '/api/garden/sowings', async ({ request }) => {
      const parsed = await parseJson(request, SaveSowingRequestSchema);
      if (parsed.response) return parsed.response;
      const sowing: SowingBatch = { ...parsed.data, id: newId() };
      const garden = repo.read();
      repo.write({ ...garden, sowings: [...(garden.sowings ?? []), sowing] });
      return json(sowing, 201);
    }),

    route('PUT', '/api/garden/sowings/:id', async ({ request, params }) => {
      const parsed = await parseJson(request, SaveSowingRequestSchema);
      if (parsed.response) return parsed.response;
      const garden = repo.read();
      const sowings = garden.sowings ?? [];
      if (!sowings.some((s) => s.id === params.id)) return error(SOWING_NOT_FOUND, 404);
      const sowing: SowingBatch = { ...parsed.data, id: params.id ?? '' };
      repo.write({ ...garden, sowings: sowings.map((s) => (s.id === sowing.id ? sowing : s)) });
      return json(sowing);
    }),

    route('DELETE', '/api/garden/sowings/:id', ({ params }) => {
      const garden = repo.read();
      const sowings = garden.sowings ?? [];
      if (!sowings.some((s) => s.id === params.id)) return error(SOWING_NOT_FOUND, 404);
      repo.write({ ...garden, sowings: sowings.filter((s) => s.id !== params.id) });
      return noContent();
    }),

    route('GET', '/api/garden/beds', () =>
      json<ListBedsResponse>({ beds: [...repo.read().beds].sort(byName) }),
    ),

    route('POST', '/api/garden/beds', async ({ request }) => {
      const parsed = await parseJson(request, SaveBedRequestSchema);
      if (parsed.response) return parsed.response;
      const bed: Bed = { ...parsed.data, id: newId() };
      const garden = repo.read();
      repo.write({ ...garden, beds: [...garden.beds, bed] });
      return json(bed, 201);
    }),

    route('GET', '/api/garden/beds/:bedId', ({ params }) => {
      const garden = repo.read();
      const bed = garden.beds.find((b) => b.id === params.bedId);
      if (!bed) return error(BED_NOT_FOUND, 404);
      return json<BedWithPlantingsResponse>({
        bed,
        plantings: garden.plantings.filter((p) => p.bedId === bed.id),
      });
    }),

    route('PUT', '/api/garden/beds/:bedId', async ({ request, params }) => {
      const parsed = await parseJson(request, SaveBedRequestSchema);
      if (parsed.response) return parsed.response;
      const garden = repo.read();
      if (!garden.beds.some((b) => b.id === params.bedId)) return error(BED_NOT_FOUND, 404);
      const bed: Bed = { ...parsed.data, id: params.bedId ?? '' };
      repo.write({ ...garden, beds: garden.beds.map((b) => (b.id === bed.id ? bed : b)) });
      return json(bed);
    }),

    route('DELETE', '/api/garden/beds/:bedId', ({ params }) => {
      const garden = repo.read();
      if (!garden.beds.some((b) => b.id === params.bedId)) return error(BED_NOT_FOUND, 404);
      repo.write({
        ...garden,
        beds: garden.beds.filter((b) => b.id !== params.bedId),
        plantings: garden.plantings.filter((p) => p.bedId !== params.bedId),
      });
      return noContent();
    }),

    route('POST', '/api/garden/beds/:bedId/plantings', async ({ request, params }) => {
      const parsed = await parseJson(request, SavePlantingRequestSchema);
      if (parsed.response) return parsed.response;
      const garden = repo.read();
      if (!garden.beds.some((b) => b.id === params.bedId)) return error(BED_NOT_FOUND, 404);
      const planting: Planting = { ...parsed.data, id: newId(), bedId: params.bedId ?? '' };
      repo.write({ ...garden, plantings: [...garden.plantings, planting] });
      return json(planting, 201);
    }),

    route('PUT', '/api/garden/beds/:bedId/plantings/:id', async ({ request, params }) => {
      const parsed = await parseJson(request, SavePlantingRequestSchema);
      if (parsed.response) return parsed.response;
      const garden = repo.read();
      const exists = garden.plantings.some((p) => p.id === params.id && p.bedId === params.bedId);
      if (!exists) return error(PLANTING_NOT_FOUND, 404);
      const planting: Planting = { ...parsed.data, id: params.id ?? '', bedId: params.bedId ?? '' };
      repo.write({
        ...garden,
        plantings: garden.plantings.map((p) => (p.id === planting.id ? planting : p)),
      });
      return json(planting);
    }),

    route('DELETE', '/api/garden/beds/:bedId/plantings/:id', ({ params }) => {
      const garden = repo.read();
      const exists = garden.plantings.some((p) => p.id === params.id && p.bedId === params.bedId);
      if (!exists) return error(PLANTING_NOT_FOUND, 404);
      repo.write({ ...garden, plantings: garden.plantings.filter((p) => p.id !== params.id) });
      return noContent();
    }),
  ];
}
