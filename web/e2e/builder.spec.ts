// The widget builder (admins, where widget admin is on): the preview draws what the form describes, and a widget
// can be created and deleted. The test deletes the widget it creates.
import { expect, signIn, test } from './fixtures';

test('an admin builds, previews, creates and deletes a custom widget', async ({ page }) => {
  await signIn(page, 'u-admin');
  await page.getByRole('button', { name: 'Widget builder' }).click();
  await expect(page.locator('#builder-page')).toBeVisible();

  // The new draft is a KPI counting customers.
  const preview = page.locator('#builder-preview');
  await expect(preview.locator('[id$="-kpi"]')).toBeVisible();
  await expect(preview.locator('#builder-preview-sql')).toContainText('SELECT');

  await page.locator('#builder-title').fill('E2E customers by segment');
  await page.locator('#builder-description').fill('Made by the end-to-end tests.');
  await page.locator('#builder-visual-bar').click();
  await page.locator('#builder-group').click();
  await page.getByRole('option', { name: 'Segment', exact: true }).click();

  await expect(preview).toContainText('E2E customers by segment');
  await expect(preview.locator('#builder-preview-visual')).toHaveText('Bar chart');
  await expect(preview.locator('#builder-preview-body svg').first()).toBeVisible();
  await expect(preview.locator('#builder-preview-sql')).toContainText('GROUP BY segment');

  await page.getByRole('button', { name: 'Create widget' }).click();
  const list = page.locator('#builder-list');
  await expect(list.getByText('E2E customers by segment')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save changes' })).toBeVisible();

  page.once('dialog', (d) => void d.accept());
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(list.getByText('E2E customers by segment')).toHaveCount(0);

  await page.getByRole('button', { name: 'Back to dashboard' }).click();
  await expect(page.locator('#dashboard-grid')).toBeVisible();
});
