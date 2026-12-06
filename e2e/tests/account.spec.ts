import type { Page } from '@playwright/test';
import { MOCK_FAILURES_KEY, openDeleteAccountDialog } from './account-helpers';
import { EXAMPLE_PREFERENCES, MEMORY_KEY, seedAssistantMemories } from './assistant-helpers';
import { expect, open, signInAs, test, USERS } from './fixtures';
import { exampleGarden, MOCK_API_KEY, seedGarden } from './garden';

// Deleting the account in the profile (T-84) against the mock: data first, then the account.

const dialog = (page: Page) => page.getByRole('alertdialog', { name: 'Konto endgültig löschen?' });
const confirm = (page: Page) => dialog(page).getByRole('button', { name: 'Endgültig löschen' });
const stored = (page: Page, key: string) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{}') as Record<string, unknown>, key);

test.describe('delete account', () => {
  test('deletes the account and its data after confirmation', async ({ page }) => {
    await signInAs(page, 'user');
    await seedGarden(page, exampleGarden);
    await open(page, '/profil', 'Profil');
    await openDeleteAccountDialog(page);
    await expect(dialog(page)).toContainText('bleiben dort, ohne Hinweis auf dich');

    const email = dialog(page).getByLabel('Gib zur Bestätigung deine E-Mail-Adresse ein');
    await expect(confirm(page)).toBeDisabled();
    await email.fill('jemand@example.com');
    await expect(confirm(page)).toBeDisabled();
    await email.fill('  TEST@example.com ');
    await expect(confirm(page)).toBeEnabled();
    await confirm(page).click();

    await expect(page).toHaveURL(/\/anmelden\?hinweis=geloescht$/);
    await expect(page.getByText('Dein Konto und deine Daten sind gelöscht.')).toBeVisible();
    const garden = (await stored(page, MOCK_API_KEY))[USERS.user.email] as { beds: unknown[] };
    expect(garden.beds).toEqual([]);

    await page.getByLabel('E-Mail').fill(USERS.user.email);
    await page.getByLabel('Passwort').fill(USERS.user.password);
    await page.getByRole('button', { name: 'Anmelden' }).click();
    await expect(page.getByText('E-Mail oder Passwort ist falsch.')).toBeVisible();
  });

  test('deletes what the assistant remembers for enabled accounts', async ({ page }) => {
    await signInAs(page, 'admin');
    await seedAssistantMemories(page, USERS.admin.email, EXAMPLE_PREFERENCES);
    await open(page, '/profil', 'Profil');
    await openDeleteAccountDialog(page);
    await dialog(page)
      .getByLabel('Gib zur Bestätigung deine E-Mail-Adresse ein')
      .fill(USERS.admin.email);
    await confirm(page).click();
    await expect(page).toHaveURL(/\/anmelden/);
    const memories = await stored(page, MEMORY_KEY);
    expect(memories[USERS.admin.email]).toEqual([]);
  });

  test('keeps the account when a step fails and lets the user try again', async ({ page }) => {
    await signInAs(page, 'user');
    // The mock API answers in the browser; it fails this request once (MOCK_FAILURES_KEY).
    await page.addInitScript((key) => {
      if (!sessionStorage.getItem('failure-seeded')) {
        sessionStorage.setItem('failure-seeded', '1');
        localStorage.setItem(key, JSON.stringify(['DELETE /api/garden/account']));
      }
    }, MOCK_FAILURES_KEY);
    await open(page, '/profil', 'Profil');
    await openDeleteAccountDialog(page);
    await dialog(page)
      .getByLabel('Gib zur Bestätigung deine E-Mail-Adresse ein')
      .fill(USERS.user.email);
    await confirm(page).click();
    await expect(dialog(page)).toContainText('Da ist etwas schiefgegangen.');
    await expect(page).toHaveURL(/\/profil$/);

    await confirm(page).click();
    await expect(page).toHaveURL(/\/anmelden\?hinweis=geloescht$/);
  });

  test.describe('in English', () => {
    test.use({ language: 'en' });

    test('asks for confirmation in English', async ({ page }) => {
      await signInAs(page, 'user');
      await open(page, '/profil', 'Profile');
      await openDeleteAccountDialog(page);
      await expect(
        page.getByRole('alertdialog', { name: 'Delete your account for good?' }),
      ).toBeVisible();
    });
  });
});
