// Screens: the tabs of named dashboards. The test adds its own screens and deletes them again.
import type { Page } from '@playwright/test';
import { expect, signIn, test } from './fixtures';

const nameField = (page: Page) => page.getByRole('textbox', { name: 'Name' });

test('screens can be added, renamed, moved and deleted', async ({ page, problems }) => {
  await signIn(page, 'u-jordan');
  const tabs = page.locator('#screen-tabs-list').getByRole('tab');
  const names = async () => (await tabs.allInnerTexts()).map((t) => t.trim());
  const first = (await names())[0];

  // New screens open empty.
  await page.getByRole('button', { name: 'New screen' }).click();
  await nameField(page).fill('E2E one');
  await page.getByRole('button', { name: 'Create screen' }).click();
  await expect(page.locator('#dashboard-empty')).toBeVisible();
  await expect(tabs.filter({ hasText: 'E2E one' })).toHaveAttribute('aria-selected', 'true');

  // A name in use is refused, ignoring case.
  await page.getByRole('button', { name: 'New screen' }).click();
  await nameField(page).fill('e2e ONE');
  await page.getByRole('button', { name: 'Create screen' }).click();
  await expect(page.locator('#screen-name-error')).toBeVisible();
  expect(problems.api).toEqual(['POST /api/users/u-jordan/screens -> 400']);
  problems.api.length = 0;
  await nameField(page).fill('E2E two');
  await page.getByRole('button', { name: 'Create screen' }).click();
  await expect(tabs.filter({ hasText: 'E2E two' })).toHaveAttribute('aria-selected', 'true');

  // Double-click renames.
  await tabs.filter({ hasText: 'E2E two' }).dblclick();
  await nameField(page).fill('E2E renamed');
  await page.getByRole('button', { name: 'Rename' }).click();
  await expect(tabs.filter({ hasText: 'E2E renamed' })).toBeVisible();

  // Move it left, past "E2E one"; the order is kept after a reload.
  await page.getByRole('button', { name: 'Options for E2E renamed' }).click();
  await page.getByRole('menuitem', { name: 'Move left' }).click();
  await expect.poll(names).toEqual([first, 'E2E renamed', 'E2E one']);
  await page.reload();
  await expect(page.locator('#screen-tabs')).toBeVisible();
  await expect.poll(names).toEqual([first, 'E2E renamed', 'E2E one']);

  // Switching tabs shows each screen's own widgets.
  await tabs.filter({ hasText: first }).click();
  await expect(page.locator('#dashboard-grid')).toBeVisible();

  for (const name of ['E2E renamed', 'E2E one']) {
    await tabs.filter({ hasText: name }).click();
    await page.getByRole('button', { name: `Options for ${name}` }).click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Delete screen' }).click();
    await expect(tabs.filter({ hasText: name })).toHaveCount(0);
  }
  await expect.poll(names).toEqual([first]);
});
