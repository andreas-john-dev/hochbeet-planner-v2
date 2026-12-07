import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, open, signInAs, test } from '../tests/fixtures';
import { bed, type Garden, PLANTS, planting, seedGuestGarden } from '../tests/garden';

// Renders the link preview apps/web/public/og-image.png (T-82): pnpm --filter e2e og-image.
// A summer bed in the editor (guest mode, mock API) next to logo, name and claim, 1200 × 630.

const publicDir = resolve(import.meta.dirname, '../../apps/web/public');
const font = readFileSync(
  resolve(
    import.meta.dirname,
    '../../apps/web/node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
  ),
).toString('base64');
const logo = readFileSync(resolve(publicDir, 'favicon.svg'), 'utf8');

const BED_ID = '01J9ZQ3W8D6V2K5M7N8P9R0W0A';
const id = (n: number) => `01J9ZQ3W8D6V2K5M7N8P9R0W1${String(n)}`;
const planted = '2026-05-18';
const sown = '2026-04-13';
const row = (n: number, plantId: string, x: number) =>
  planting(id(n), BED_ID, plantId, {
    kind: 'ROW',
    origin: 'DIRECT_SOW',
    x,
    y: 10,
    orientation: 'V',
    lengthCm: 80,
    startDate: sown,
  });

// Tomatoes with basil and lettuce, carrots with onions: mostly good neighbours, one warning.
const garden: Garden = {
  beds: [bed(BED_ID, 'Hochbeet Süd', 200, 100)],
  plantings: [
    planting(id(1), BED_ID, PLANTS.tomato, { x: 30, y: 30, startDate: planted }),
    planting(id(2), BED_ID, PLANTS.tomato, { x: 90, y: 30, startDate: planted }),
    planting(id(3), BED_ID, PLANTS.basil, { x: 20, y: 80, startDate: planted }),
    planting(id(4), BED_ID, PLANTS.basil, { x: 45, y: 80, startDate: planted }),
    planting(id(5), BED_ID, PLANTS.lettuce, { x: 75, y: 80, startDate: planted }),
    planting(id(6), BED_ID, PLANTS.lettuce, { x: 100, y: 80, startDate: planted }),
    row(7, PLANTS.carrot, 135),
    row(8, PLANTS.onion, 160),
    row(9, PLANTS.carrot, 185),
  ],
};

const card = (shot: string) => `<!doctype html>
<style>
  @font-face {
    font-family: Inter;
    src: url(data:font/woff2;base64,${font}) format('woff2');
    font-weight: 100 900;
  }
  html, body { margin: 0; }
  body {
    position: relative;
    width: 1200px;
    height: 630px;
    overflow: hidden;
    background: #f8f8f4;
    color: #1d2520;
    font-family: Inter, sans-serif;
  }
  .text {
    position: absolute;
    inset: 0 auto 0 72px;
    width: 440px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 28px;
  }
  .logo svg { display: block; width: 96px; height: 96px; }
  h1 { margin: 0; font-size: 52px; line-height: 1.1; font-weight: 700; letter-spacing: -0.02em; white-space: nowrap; }
  p { margin: 0; font-size: 28px; line-height: 1.35; color: #4b5650; }
  .shot {
    position: absolute;
    left: 548px;
    top: 64px;
    width: 700px;
    height: 502px;
    border-radius: 24px;
    object-fit: cover;
    object-position: left center;
    box-shadow: 0 24px 64px rgb(29 48 32 / 0.18), 0 2px 6px rgb(29 48 32 / 0.08);
  }
</style>
<div class="text">
  <div class="logo">${logo}</div>
  <h1>Hochbeet-Planer</h1>
  <p>Hochbeete Woche für Woche planen, mit Warnungen zu Abstand, Nachbarn und Fruchtfolge.</p>
</div>
<img class="shot" src="data:image/png;base64,${shot}" alt="" />`;

test.use({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });

test('renders og-image.png', async ({ page, browser }) => {
  await signInAs(page, 'guest');
  await seedGuestGarden(page, garden);
  await page.emulateMedia({ colorScheme: 'light' });
  await open(page, `/beete/${BED_ID}?woche=2026-06-15`, 'Hochbeet Süd');
  const canvas = page.getByTestId('bed-canvas');
  await expect(canvas).toBeVisible();
  await expect(canvas.locator('[data-status="warning"]')).not.toHaveCount(0);
  const shot = await canvas.screenshot({ animations: 'disabled' });

  const cardPage = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    deviceScaleFactor: 1,
  });
  await cardPage.setContent(card(shot.toString('base64')));
  await cardPage.evaluate(() => document.fonts.ready);
  writeFileSync(resolve(publicDir, 'og-image.png'), await cardPage.screenshot());
  await cardPage.close();
});
