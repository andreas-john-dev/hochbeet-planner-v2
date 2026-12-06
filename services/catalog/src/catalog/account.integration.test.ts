import { PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import type {
  CatalogPlant,
  ListPlantsResponse,
  ListPublicPlantsResponse,
  PlantFields,
  PublicationQueueResponse,
} from '@hochbeet/contracts';
import { createLogger } from '@hochbeet/service-kit';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { writeSeed } from '../seed/handler';
import { seedItems } from '../seed/items';
import { overrideSk, userPk } from '../table';
import { startCatalogTable } from '../test/dynamodb-local';
import { authorized, seedPlant, USER_A, USER_B } from '../test/fixtures';
import { CatalogRepository } from './repository';

const USER_C = 'a1b2c3d4-0000-4000-8000-00000000000c';
const USER_D = 'a1b2c3d4-0000-4000-8000-00000000000d';
const USER_E = 'a1b2c3d4-0000-4000-8000-00000000000e';
const ADMIN = 'a1b2c3d4-0000-4000-8000-0000000000ad';

// Deleting an account (T-84): own plants, overrides and imports go, the global catalogue stays.
describe('DELETE /api/catalog/account against DynamoDB Local', () => {
  let db: Awaited<ReturnType<typeof startCatalogTable>>;
  let app: ReturnType<typeof createApp>;
  const basil = seedPlant('Basilikum');

  const fields = (name: string): PlantFields => {
    const { id: _id, translations: _translations, ...rest } = seedPlant('Erdbeere');
    return { ...rest, name, goodNeighbors: [], badNeighbors: [] };
  };
  const call = (userId: string, method: string, path: string, body?: unknown, groups?: string) =>
    app.request(
      `/api/catalog${path}`,
      body === undefined
        ? { method }
        : { method, body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } },
      authorized(userId, groups),
    );
  const asAdmin = (method: string, path: string, body?: unknown) =>
    call(ADMIN, method, path, body, '[admins]');
  const list = async (userId: string) =>
    ((await (await call(userId, 'GET', '/plants')).json()) as ListPlantsResponse).plants;
  const create = async (userId: string, name: string) =>
    (await (await call(userId, 'POST', '/plants', fields(name))).json()) as CatalogPlant;
  const itemsOf = async (userId: string) =>
    (
      await db.client.send(
        new QueryCommand({
          TableName: db.tableName,
          KeyConditionExpression: 'PK = :pk',
          ExpressionAttributeValues: { ':pk': userPk(userId) },
        }),
      )
    ).Items ?? [];

  /** All items of the user, following pagination (`itemsOf` reads one page only). */
  const allItemsOf = async (userId: string) => {
    const items: Record<string, unknown>[] = [];
    let startKey: Record<string, unknown> | undefined;
    do {
      const page = await db.client.send(
        new QueryCommand({
          TableName: db.tableName,
          KeyConditionExpression: 'PK = :pk',
          ExpressionAttributeValues: { ':pk': userPk(userId) },
          ExclusiveStartKey: startKey,
        }),
      );
      items.push(...(page.Items ?? []));
      startKey = page.LastEvaluatedKey;
    } while (startKey);
    return items;
  };

  beforeAll(async () => {
    db = await startCatalogTable();
    await writeSeed(db.client, db.tableName, seedItems());
    app = createApp({
      store: new CatalogRepository(db.client, db.tableName),
      logger: createLogger({}, () => undefined),
      now: () => new Date('2026-10-07T10:00:00Z'),
    });
  }, 120_000);

  afterAll(async () => {
    await db.stop();
  });

  it('deletes own plants, overrides and imports of the caller only', async () => {
    await create(USER_A, 'Gurke Moneta');
    expect(
      (await call(USER_A, 'PUT', `/plants/${basil.id}/override`, { spacingInRowCm: 40 })).status,
    ).toBe(200);
    const imported = await call(USER_A, 'POST', '/import', {
      importId: '01J9ZQ3W8D6V2K5M7N8P9R0XYZ',
      ownPlants: [],
      overrides: [],
    });
    expect(imported.status).toBe(200);
    const other = await create(USER_B, 'Zucchini Gelb');

    expect((await call(USER_A, 'DELETE', '/account')).status).toBe(204);

    expect(await itemsOf(USER_A)).toEqual([]);
    const plants = await list(USER_A);
    expect(plants.filter((p) => p.source === 'OWN')).toEqual([]);
    expect(plants.filter((p) => p.overridden)).toEqual([]);
    expect(plants.length).toBeGreaterThan(50);
    expect((await list(USER_B)).map((p) => p.id)).toContain(other.id);
  });

  it('keeps an accepted variety in the global catalogue and drops pending requests', async () => {
    const accepted = await create(USER_C, 'Zitronenmelisse');
    const pending = await create(USER_C, 'Pfefferminze');
    for (const plant of [accepted, pending]) {
      expect((await call(USER_C, 'POST', `/plants/${plant.id}/publication`)).status).toBe(200);
    }
    expect((await asAdmin('POST', `/admin/publications/${accepted.id}/approve`, {})).status).toBe(
      200,
    );

    expect((await call(USER_C, 'DELETE', '/account')).status).toBe(204);

    const publicPlants = (
      (await (await call(USER_B, 'GET', '/public/plants')).json()) as ListPublicPlantsResponse
    ).plants;
    expect(publicPlants.map((p) => p.id)).toContain(accepted.id);
    expect((await list(USER_B)).find((p) => p.id === accepted.id)?.source).toBe('GLOBAL');
    expect((await list(USER_B)).map((p) => p.id)).not.toContain(pending.id);
    const queue = (await (
      await asAdmin('GET', '/admin/publications')
    ).json()) as PublicationQueueResponse;
    expect(queue.requests).toEqual([]);
  });

  it('deletes more items than one page of a query', async () => {
    // About 8 KB per item: 150 items exceed the 1 MB of one query page and 25 parallel deletes.
    const filler = 'x'.repeat(8_000);
    for (let i = 0; i < 150; i++) {
      await db.client.send(
        new PutCommand({
          TableName: db.tableName,
          Item: { PK: userPk(USER_E), SK: overrideSk(String(i).padStart(3, '0')), filler },
        }),
      );
    }

    expect((await call(USER_E, 'DELETE', '/account')).status).toBe(204);
    expect(await allItemsOf(USER_E)).toEqual([]);
  });

  it('answers 204 when there is nothing (more) to delete', async () => {
    expect((await call(USER_D, 'DELETE', '/account')).status).toBe(204);
    expect((await call(USER_D, 'DELETE', '/account')).status).toBe(204);
  });
});
