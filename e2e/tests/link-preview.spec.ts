import { Buffer } from 'node:buffer';
import { expect, test } from './fixtures';

// Link preview (T-82): crawlers like LinkedIn's read the static index.html without running
// JavaScript, so the tags are checked with JavaScript off.

const ORIGIN = 'https://hochbeet.andi-john-dev.de';

const TAGS = {
  'meta[name="description"]': /Hochbeete im Browser planen/,
  'meta[property="og:type"]': 'website',
  'meta[property="og:site_name"]': 'Hochbeet-Planer',
  'meta[property="og:title"]': 'Hochbeet-Planer',
  'meta[property="og:description"]': /Starkzehrern und Fruchtfolge/,
  'meta[property="og:url"]': `${ORIGIN}/`,
  'meta[property="og:image"]': `${ORIGIN}/og-image.png`,
  'meta[property="og:image:type"]': 'image/png',
  'meta[property="og:image:width"]': '1200',
  'meta[property="og:image:height"]': '630',
  'meta[property="og:image:alt"]': /Hochbeet im Editor/,
  'meta[property="og:locale"]': 'de_DE',
  'meta[property="og:locale:alternate"]': 'en_GB',
  'meta[name="twitter:card"]': 'summary_large_image',
};

test.use({ javaScriptEnabled: false });

test('index.html carries description, Open Graph and Twitter tags', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The same index.html on every device: checked once.');
  await page.goto('/anmelden');
  for (const [selector, content] of Object.entries(TAGS)) {
    await expect(page.locator(selector), selector).toHaveAttribute('content', content);
  }
  expect(await page.title()).toBe('Hochbeet-Planer');
});

test('serves the preview image as a 1200 × 630 PNG under 300 KB', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The same file on every device: checked once.');
  await page.goto('/anmelden');
  const image = await page.locator('meta[property="og:image"]').getAttribute('content');
  const response = await page.request.get(new URL(image ?? '').pathname);
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('image/png');
  const png = await response.body();
  expect(png.length).toBeLessThan(300 * 1024);
  // PNG signature, then the IHDR chunk with width and height (big-endian) at bytes 16 and 20.
  expect(png.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  expect({ width: png.readUInt32BE(16), height: png.readUInt32BE(20) }).toEqual({
    width: 1200,
    height: 630,
  });
});
