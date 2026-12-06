import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, open, signInAs, test, USERS } from './fixtures';
import { EXAMPLE_BED_ID, exampleGarden, seedGarden } from './garden';

// The desktop sidebar collapses to an icon rail (T-80); the choice stays on the device.

const sidebar = (page: Page) => page.locator('aside[data-screenshot="sidebar"]');

async function width(page: Page, testId: string) {
  const box = await page.getByTestId(testId).boundingBox();
  return box?.width ?? 0;
}

test.beforeEach(({ isMobile }) => {
  test.skip(isMobile, 'Phones keep the bottom navigation.');
});

test('collapses to icons, navigates and keeps the choice after a reload', async ({ page }) => {
  await signInAs(page, 'user');
  await open(page, '/beete', 'Meine Beete');
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' });
  const expandedWidth = (await sidebar(page).boundingBox())?.width ?? 0;
  expect(expandedWidth).toBeGreaterThan(200);
  await expect(nav.getByRole('link', { name: 'Katalog' })).toContainText('Katalog');

  const collapse = page.getByRole('button', { name: 'Menü einklappen' });
  await expect(collapse).toHaveAttribute('aria-expanded', 'true');
  await collapse.click();
  const expand = page.getByRole('button', { name: 'Menü ausklappen' });
  await expect(expand).toHaveAttribute('aria-expanded', 'false');
  expect((await sidebar(page).boundingBox())?.width ?? 0).toBeLessThan(80);
  // The links keep their names (for screen readers) and show them as tooltip.
  const catalog = nav.getByRole('link', { name: 'Katalog' });
  await expect(catalog).toHaveAttribute('title', 'Katalog');
  await expect(catalog.getByText('Katalog')).not.toBeInViewport({ ratio: 0.5 });
  await expect(page.getByRole('button', { name: 'Abmelden' })).toBeVisible();
  await expect(page.getByText(USERS.user.email)).toBeHidden();

  await catalog.click();
  await expect(page.getByRole('heading', { level: 1, name: 'Pflanzenkatalog' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Menü ausklappen' })).toBeVisible();

  await page.getByRole('button', { name: 'Menü ausklappen' }).click();
  await expect(page.getByRole('button', { name: 'Menü einklappen' })).toBeVisible();
  expect((await sidebar(page).boundingBox())?.width ?? 0).toBe(expandedWidth);
});

test('gives the bed editor more room when collapsed', async ({ page }) => {
  await signInAs(page, 'user');
  await seedGarden(page, exampleGarden);
  await open(page, `/beete/${EXAMPLE_BED_ID}`, 'Hochbeet Süd');
  const before = await width(page, 'bed-canvas');
  await page.getByRole('button', { name: 'Menü einklappen' }).click();
  await expect.poll(() => width(page, 'bed-canvas')).toBeGreaterThan(before + 100);
});

test('the collapsed sidebar has no WCAG A/AA violations', async ({ page }) => {
  await signInAs(page, 'user');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, '/beete', 'Meine Beete');
  await page.getByRole('button', { name: 'Menü einklappen' }).click();
  const { violations } = await new AxeBuilder({ page })
    .include('aside[data-screenshot="sidebar"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});

test('keeps the lower controls reachable on a short window', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 420 });
  await signInAs(page, 'user');
  await open(page, '/beete', 'Meine Beete');
  await page.getByRole('button', { name: 'Menü einklappen' }).click();
  const github = sidebar(page).getByRole('link', { name: 'Open Source auf GitHub' });
  await github.scrollIntoViewIfNeeded();
  await expect(github).toBeInViewport();
});
