import { expect, test } from '@playwright/test';

// Read-only checks without sign-in; the signed-in run with the smoke user is in garden.smoke.ts.

test('start page sends signed-out visitors to the sign-in page', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/anmelden/);
  await expect(page.getByRole('heading', { level: 1, name: 'Anmelden' })).toBeVisible();
  await expect(page.getByLabel('E-Mail')).toBeVisible();
});

test('protected deep links survive a reload and keep the target', async ({ page }) => {
  const response = await page.goto('/katalog');
  expect(response?.status()).toBe(200);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Anmelden' })).toBeVisible();
  expect(new URL(page.url()).searchParams.get('redirect')).toBe('/katalog');
});

test('unknown deep links are served by the SPA (no CloudFront 403/404)', async ({ page }) => {
  const response = await page.goto('/gibt-es-nicht/123');
  expect(response?.status()).toBe(200);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Seite nicht gefunden' })).toBeVisible();
});

test('config.json is served fresh and contains the Cognito settings', async ({ request }) => {
  const response = await request.get('/config.json');
  expect(response.status()).toBe(200);
  expect(response.headers()['cache-control']).toBe('no-cache');
  const config = (await response.json()) as Record<string, unknown>;
  expect(config).toEqual({
    region: 'eu-central-1',
    userPoolId: expect.stringMatching(/^eu-central-1_\w+$/) as unknown,
    userPoolClientId: expect.stringMatching(/^\w+$/) as unknown,
  });
});

test('hashed assets are cached long', async ({ page, request }) => {
  await page.goto('/beete');
  const script = await page.locator('script[type="module"][src^="/assets/"]').getAttribute('src');
  expect(script).toBeTruthy();
  const response = await request.get(script ?? '');
  expect(response.status()).toBe(200);
  expect(response.headers()['cache-control']).toBe('public, max-age=31536000, immutable');
});

test('catalog API is routed through CloudFront and rejects requests without a valid token', async ({
  request,
}) => {
  const withoutToken = await request.get('/api/catalog/plants');
  expect(withoutToken.status()).toBe(401);
  const withBadToken = await request.get('/api/catalog/plants', {
    headers: { Authorization: 'Bearer not-a-jwt' },
  });
  expect(withBadToken.status()).toBe(401);
});

test('public catalogue works without a token and is cached by CloudFront', async ({ request }) => {
  const response = await request.get('/api/catalog/public/plants');
  expect(response.status()).toBe(200);
  expect(response.headers()['cache-control']).toBe('public, max-age=300');
  const { plants } = (await response.json()) as { plants: Record<string, unknown>[] };
  expect(plants.length).toBeGreaterThanOrEqual(56);
  expect(plants[0]).not.toHaveProperty('source');
  // Within five minutes CloudFront answers from its cache; a few tries, because the edge
  // location has several cache servers.
  await expect
    .poll(async () => (await request.get('/api/catalog/public/plants')).headers()['x-cache'], {
      intervals: [500, 1000, 1000, 2000],
      timeout: 10_000,
    })
    .toMatch(/^(Hit|RefreshHit) from cloudfront$/);
});

test('garden API is routed through CloudFront and rejects requests without a valid token', async ({
  request,
}) => {
  expect((await request.get('/api/garden/beds')).status()).toBe(401);
  const withBadToken = await request.get('/api/garden/beds', {
    headers: { Authorization: 'Bearer not-a-jwt' },
  });
  expect(withBadToken.status()).toBe(401);
});

test('link preview points to this deployment and its image is served', async ({
  browser,
  baseURL,
}) => {
  // The absolute URLs in index.html are fixed to prod's domain (T-82); a stage with another
  // domain needs them set at build time instead. Crawlers don't run JavaScript.
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  const origin = new URL(baseURL ?? '').origin;
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', `${origin}/`);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    `${origin}/og-image.png`,
  );
  const image = await page.request.get('/og-image.png');
  expect(image.status()).toBe(200);
  expect(image.headers()['content-type']).toContain('image/png');
  await context.close();
});
