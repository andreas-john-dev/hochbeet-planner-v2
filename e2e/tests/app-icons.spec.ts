import { expect, test } from './fixtures';

// App icons (T-79): linked in index.html and served from apps/web/public.

const ICONS = [
  {
    selector: 'link[rel="icon"][type="image/svg+xml"]',
    href: '/favicon.svg',
    type: 'image/svg+xml',
  },
  { selector: 'link[rel="icon"][sizes="32x32"]', href: '/favicon.ico', type: 'image/' },
  { selector: 'link[rel="apple-touch-icon"]', href: '/apple-touch-icon.png', type: 'image/png' },
];

test('links the app icons and serves them', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The same index.html on every device: checked once.');
  await page.goto('/anmelden');
  for (const { selector, href, type } of ICONS) {
    await expect(page.locator(selector)).toHaveAttribute('href', href);
    const response = await page.request.get(href);
    expect(response.status(), href).toBe(200);
    expect(response.headers()['content-type'], href).toContain(type);
  }
});
