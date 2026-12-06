import type { Page } from '@playwright/test';
import { expect, open, signInAs, test } from './fixtures';
import type { Access } from './pages';

const REPOSITORY_URL = 'https://github.com/andreas-john-dev/hochbeet-planner-v2';

test.describe('legal pages', () => {
  for (const access of ['public', 'guest', 'user'] as const satisfies readonly Access[]) {
    test(`privacy policy and imprint are open to ${access}`, async ({ page }) => {
      await signInAs(page, access);
      await open(page, '/datenschutz', 'Datenschutzerklärung');
      await expect(page).toHaveURL(/\/datenschutz$/);
      await open(page, '/impressum', 'Impressum');
      await expect(page).toHaveURL(/\/impressum$/);
    });
  }

  test('imprint names the operator', async ({ page }) => {
    await open(page, '/impressum', 'Impressum');
    const main = page.getByRole('main');
    await expect(main).toContainText('Andreas John');
    await expect(main).toContainText('Johann-Strauß-Straße 13');
    await expect(main).toContainText('84494 Neumarkt-Sankt Veit');
    await expect(main.getByRole('link', { name: 'andi-john-dev@gmx.net' }).first()).toHaveAttribute(
      'href',
      'mailto:andi-john-dev@gmx.net',
    );
  });

  test('privacy policy links to the source code', async ({ page }) => {
    await open(page, '/datenschutz', 'Datenschutzerklärung');
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { name: 'Open Source' })).toBeVisible();
    const github = main.locator(`a[href="${REPOSITORY_URL}"]`).first();
    await expect(github).toBeVisible();
    await expect(github).toHaveAttribute('rel', /noreferrer/);
    await expect(main).toContainText('Bayerisches Landesamt für Datenschutzaufsicht');
  });

  test('privacy policy says what becomes public and what is logged', async ({ page }) => {
    await open(page, '/datenschutz', 'Datenschutzerklärung');
    const main = page.getByRole('main');
    // A suggested variety, once accepted, is part of the public catalogue.
    await expect(main).toContainText('öffentlich');
    // Page requests are not logged, unlike requests to the app's API (section "Protokolle").
    await expect(main).toContainText('Die Seitenaufrufe selbst werden nicht protokolliert.');
  });

  test('privacy policy separates the two logs and highlights the right to object', async ({
    page,
  }) => {
    await open(page, '/datenschutz', 'Datenschutzerklärung');
    const main = page.getByRole('main');
    // App requests without IP address; only the sign-in log of AWS has it.
    await expect(main).toContainText('IP-Adressen und der Inhalt deiner Fragen landen dort nicht.');
    await expect(main).toContainText('Anders bei der Anmeldung');
    await expect(main.locator('strong', { hasText: 'Widerspruch' })).toBeVisible();
  });

  test('privacy policy explains deleting the account in the profile', async ({ page }) => {
    await open(page, '/datenschutz', 'Datenschutzerklärung');
    const main = page.getByRole('main');
    await expect(main).toContainText('Im Profil kannst du dein Konto jederzeit löschen');
    await expect(main).toContainText('nach höchstens 35 Tagen');
  });

  test.describe('in English', () => {
    test.use({ language: 'en' });

    test('shows both pages in English', async ({ page }) => {
      await open(page, '/datenschutz', 'Privacy policy');
      await open(page, '/impressum', 'Legal notice');
      await expect(page.getByRole('main')).toContainText('Johann-Strauß-Straße 13');
    });
  });
});

test.describe('links to the legal pages', () => {
  const legalNav = (page: Page) =>
    page.getByRole('navigation', { name: 'Rechtliches' }).filter({ visible: true });

  test('sidebar links to privacy policy, imprint and GitHub, also collapsed', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'Phones have the links at the end of the page.');
    await signInAs(page, 'user');
    await open(page, '/beete', 'Meine Beete');
    await expect(
      legalNav(page).getByRole('link', { name: 'Open Source auf GitHub' }),
    ).toHaveAttribute('href', REPOSITORY_URL);
    await legalNav(page).getByRole('link', { name: 'Datenschutz' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Datenschutzerklärung' }),
    ).toBeVisible();

    await open(page, '/beete', 'Meine Beete');
    await page.getByRole('button', { name: 'Menü einklappen' }).click();
    const imprint = legalNav(page).getByRole('link', { name: 'Impressum' });
    await expect(imprint).toHaveAttribute('title', 'Impressum');
    await imprint.click();
    await expect(page.getByRole('heading', { level: 1, name: 'Impressum' })).toBeVisible();
  });

  test('phones show the links at the end of the page', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'The desktop has them in the sidebar.');
    await signInAs(page, 'guest');
    await open(page, '/beete', 'Meine Beete');
    const imprint = legalNav(page).getByRole('link', { name: 'Impressum' });
    await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    await expect(imprint).toBeInViewport();
    // Not hidden behind the bottom navigation.
    const link = await imprint.boundingBox();
    const bottomNav = await page.locator('[data-screenshot="bottom-nav"]').boundingBox();
    expect((link?.y ?? 0) + (link?.height ?? 0)).toBeLessThanOrEqual(bottomNav?.y ?? 0);
  });

  test('sign-in pages link to the legal pages', async ({ page }) => {
    await open(page, '/anmelden', 'Anmelden');
    await expect(legalNav(page).getByRole('link', { name: 'Datenschutz' })).toHaveAttribute(
      'href',
      '/datenschutz',
    );
    await expect(legalNav(page).getByRole('link', { name: 'Impressum' })).toHaveAttribute(
      'href',
      '/impressum',
    );
    await open(page, '/registrieren', 'Registrieren');
    await expect(
      page.getByRole('main').getByRole('link', { name: 'Datenschutzerklärung' }),
    ).toHaveAttribute('href', '/datenschutz');
  });

  test('legal pages link to each other', async ({ page }) => {
    await open(page, '/datenschutz', 'Datenschutzerklärung');
    await legalNav(page).getByRole('link', { name: 'Impressum' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Impressum' })).toBeVisible();
  });
});
