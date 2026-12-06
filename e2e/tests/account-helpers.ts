import { expect, type Page } from '@playwright/test';

/** Opens the dialog that deletes the account (T-84), in either language. */
export async function openDeleteAccountDialog(page: Page) {
  await page.getByRole('button', { name: /^(Konto löschen|Delete account)$/ }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
}
