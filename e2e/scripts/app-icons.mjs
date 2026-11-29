// Renders the app icons from apps/web/public/favicon.svg with Chromium (T-79):
// apple-touch-icon.png (180 px, full bleed: iOS rounds the corners itself) and favicon.ico
// (32 px PNG inside an ICO container). Run after changing the SVG: pnpm --filter e2e icons
import { Buffer } from 'node:buffer';
import { readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { URL } from 'node:url';
import { chromium } from '@playwright/test';

const publicDir = new URL('../../apps/web/public/', import.meta.url);
const svg = readFileSync(new URL('favicon.svg', publicDir), 'utf8');

/** PNG of the SVG at `size` px; `square` drops the rounded corners. */
async function render(page, size, square) {
  const source = square ? svg.replace(/ rx="7"/, '') : svg;
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${source}`,
  );
  return page.locator('svg').screenshot({ omitBackground: true });
}

/** An ICO file with one PNG image (supported by every browser since IE Vista era). */
function ico(png, size) {
  const header = Buffer.alloc(22);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(1, 4); // one image
  header.writeUInt8(size, 6);
  header.writeUInt8(size, 7);
  header.writeUInt8(0, 8); // no palette
  header.writeUInt8(0, 9);
  header.writeUInt16LE(1, 10); // colour planes
  header.writeUInt16LE(32, 12); // bits per pixel
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(22, 18); // offset of the image
  return Buffer.concat([header, png]);
}

const browser = await chromium.launch(
  process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
);
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  writeFileSync(new URL('apple-touch-icon.png', publicDir), await render(page, 180, true));
  writeFileSync(new URL('favicon.ico', publicDir), ico(await render(page, 32, false), 32));
} finally {
  await browser.close();
}
