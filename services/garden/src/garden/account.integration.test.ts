import { PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import type {
  Bed,
  GardenSettings,
  ListBedsResponse,
  ListSowingsResponse,
} from '@hochbeet/contracts';
import { createLogger } from '@hochbeet/service-kit';
import { authorized, startDynamoDbTable } from '@hochbeet/service-kit/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { gardenTable, importSk, plantingSk, userPk } from '../table';
import { GardenRepository } from './repository';

const USER_A = 'a1b2c3d4-0000-4000-8000-00000000000a';
const USER_B = 'a1b2c3d4-0000-4000-8000-00000000000b';
const USER_C = 'a1b2c3d4-0000-4000-8000-00000000000c';
const USER_D = 'a1b2c3d4-0000-4000-8000-00000000000d';
const TOMATO = '01J9ZQ3W8D6V2K5M7N8P9R0TMT';

// Deleting an account (T-84): everything under the caller's partition, nothing else.
describe('DELETE /api/garden/account against DynamoDB Local', () => {
  let db: Awaited<ReturnType<typeof startDynamoDbTable>>;
  let app: ReturnType<typeof createApp>;

  const call = (userId: string, method: string, path: string, body?: unknown) =>
    app.request(
      `/api/garden${path}`,
      body === undefined
        ? { method }
        : { method, body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } },
      authorized(userId),
    );
  const json = async <T>(response: Response | Promise<Response>) =>
    (await (await response).json()) as T;
  const createBed = (userId: string, name: string) =>
    json<Bed>(
      call(userId, 'POST', '/beds', {
        name,
        widthCm: 200,
        depthCm: 100,
        mainRowDirection: 'V',
        soilRenewals: [],
      }),
    );
  const itemsOf = async (userId: string) => {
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
    db = await startDynamoDbTable(gardenTable, 'garden');
    app = createApp({
      store: new GardenRepository(db.client, db.tableName),
      logger: createLogger({}, () => undefined),
    });
  }, 120_000);

  afterAll(async () => {
    await db.stop();
  });

  it('deletes all beds, plantings, sowings, settings and imports of the caller only', async () => {
    const bed = await createBed(USER_A, 'Hochbeet Süd');
    const planting = await call(USER_A, 'POST', `/beds/${bed.id}/plantings`, {
      plantId: TOMATO,
      origin: 'TRANSPLANT',
      kind: 'SINGLE',
      x: 20,
      y: 20,
      startDate: '2026-05-18',
      endDate: null,
      removedDate: null,
    });
    expect(planting.status).toBe(201);
    const sowing = await call(USER_A, 'POST', '/sowings', {
      plantId: TOMATO,
      sowDate: '2026-03-09',
      sownCount: 12,
      aliveCount: 12,
      stage: 'SOWN',
    });
    expect(sowing.status).toBe(201);
    expect(
      (await call(USER_A, 'PUT', '/settings', { lastFrost: '04-20', view: 'EXPERT' })).status,
    ).toBe(200);
    await db.client.send(
      new PutCommand({
        TableName: db.tableName,
        Item: { PK: userPk(USER_A), SK: importSk('i-1'), ids: {} },
      }),
    );
    await createBed(USER_B, 'Nachbarbeet');

    const response = await call(USER_A, 'DELETE', '/account');

    expect(response.status).toBe(204);
    expect(await itemsOf(USER_A)).toEqual([]);
    expect((await json<ListBedsResponse>(call(USER_A, 'GET', '/beds'))).beds).toEqual([]);
    expect((await json<ListSowingsResponse>(call(USER_A, 'GET', '/sowings'))).sowings).toEqual([]);
    expect(await json<GardenSettings>(call(USER_A, 'GET', '/settings'))).toEqual({
      lastFrost: '05-15',
      view: 'SIMPLE',
    });
    const other = await json<ListBedsResponse>(call(USER_B, 'GET', '/beds'));
    expect(other.beds.map((b) => b.name)).toEqual(['Nachbarbeet']);
  });

  it('deletes more items than one page of a query', async () => {
    // About 8 KB per item: 150 items exceed the 1 MB of one query page.
    const filler = 'x'.repeat(8_000);
    for (let i = 0; i < 150; i++) {
      await db.client.send(
        new PutCommand({
          TableName: db.tableName,
          Item: { PK: userPk(USER_C), SK: plantingSk('bed', String(i).padStart(3, '0')), filler },
        }),
      );
    }

    expect((await call(USER_C, 'DELETE', '/account')).status).toBe(204);
    expect(await itemsOf(USER_C)).toEqual([]);
  });

  it('answers 204 when there is nothing (more) to delete', async () => {
    expect((await call(USER_D, 'DELETE', '/account')).status).toBe(204);
    expect((await call(USER_D, 'DELETE', '/account')).status).toBe(204);
  });
});
