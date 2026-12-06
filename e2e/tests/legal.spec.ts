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

  test.describe('in English', () => {
    test.use({ language: 'en' });

    test('shows both pages in English', async ({ page }) => {
      await open(page, '/datenschutz', 'Privacy policy');
      await open(page, '/impressum', 'Legal notice');
      await expect(page.getByRole('main')).toContainText('Johann-Strauß-Straße 13');
    });
  });
});
