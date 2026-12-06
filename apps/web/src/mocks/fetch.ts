import { localRoutes } from '@/lib/local-api/routes';
import { error, handle, localizeResponse, requestLocale, toRequest } from '@/lib/local-api/router';
import { assistantRoutes } from './assistant';
import { mockRoutes, publicRoutes, userOf } from './handlers';
import { MockStore } from './store';

/**
 * `fetch` for the mock API mode: requests under /api are answered in the browser, per test
 * user from the mock ID token, by the local API plus the mock-only publication and admin
 * routes; everything else uses the real fetch. Loaded on demand only.
 */
export function createMockFetch(store = new MockStore()): typeof fetch {
  return async (input, init) => {
    const request = toRequest(input, init);
    if (!new URL(request.url).pathname.startsWith('/api/')) return fetch(input, init);
    const user = userOf(request);
    // Like the catalog service: /public/* works without a token, everything else needs one.
    if (new URL(request.url).pathname.startsWith('/api/catalog/public/')) {
      return handle(publicRoutes(store), request);
    }
    if (!user) return localizeResponse(error('signIn', 401), requestLocale(request));
    if (store.takeFailure(request.method, new URL(request.url).pathname)) {
      return localizeResponse(error('server', 500), requestLocale(request));
    }
    const routes = [
      ...localRoutes({
        repo: store.repository(user.id),
        globals: () => store.readCatalog(),
        onAccountDeleted: (service) => {
          store.deleteImports(user.id, service);
        },
      }),
      ...mockRoutes(store, user),
      ...assistantRoutes(store, user),
    ];
    return handle(routes, request);
  };
}
