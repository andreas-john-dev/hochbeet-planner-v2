import { ASSISTANT_SESSION_HEADER } from '@hochbeet/contracts';
import { describe, expect, it } from 'vitest';
import { deleteAccountData } from './account';
import { ApiError, type ApiFetch } from './api';
import { ASSISTANT_PATH } from './assistant';

/** Records every call; `failOn` lets one path fail like a service error. */
function fakeApi(failOn?: string) {
  const calls: { method: string | undefined; path: string; body: unknown; session: boolean }[] = [];
  const api = ((path: string, init: RequestInit) => {
    const headers = new Headers(init.headers);
    calls.push({
      method: init.method,
      path,
      body: typeof init.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined,
      session: headers.has(ASSISTANT_SESSION_HEADER),
    });
    if (path === failOn) return Promise.reject(new ApiError(500, undefined));
    return Promise.resolve(undefined);
  }) as ApiFetch;
  return { api, calls };
}

describe('deleteAccountData', () => {
  // Garden first: if the user gives up after a failure, no planting points to a deleted plant.
  it('deletes garden, catalog and assistant data in this order', async () => {
    const { api, calls } = fakeApi();
    await deleteAccountData(api, { assistant: true });
    expect(calls.map((c) => [c.method, c.path])).toEqual([
      ['DELETE', '/api/garden/account'],
      ['DELETE', '/api/catalog/account'],
      ['POST', ASSISTANT_PATH],
    ]);
    expect(calls[2]?.body).toMatchObject({ account: 'delete' });
    expect(calls[2]?.session).toBe(true);
  });

  it('skips the assistant for accounts without it', async () => {
    const { api, calls } = fakeApi();
    await deleteAccountData(api, { assistant: false });
    expect(calls.map((c) => c.path)).toEqual(['/api/garden/account', '/api/catalog/account']);
  });

  it('stops at the first failure', async () => {
    const { api, calls } = fakeApi('/api/garden/account');
    await expect(deleteAccountData(api, { assistant: true })).rejects.toBeInstanceOf(ApiError);
    expect(calls.map((c) => c.path)).toEqual(['/api/garden/account']);
  });
});
