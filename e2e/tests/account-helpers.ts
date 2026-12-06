import { expect, type Page } from '@playwright/test';

/** Mock requests that fail once with 500 (MOCK_FAILURES_KEY in apps/web/src/mocks/store.ts). */
export const MOCK_FAILURES_KEY = 'hochbeet-mock-failures';

/** Opens the dialog that deletes the account (T-84), in either language. */
export async function openDeleteAccountDialog(page: Page) {
  await page.getByRole('button', { name: /^(Konto löschen|Delete account)$/ }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
}
