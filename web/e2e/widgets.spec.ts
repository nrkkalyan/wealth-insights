// What the widget menu offers on a dashboard: maximize, "Show as" (kept per user), sorting a table, and for admins the
// widget editor. Each test leaves the user's dashboard and the widgets as they were.
import type { Page } from '@playwright/test';
import { expect, expectWidgetsDrawn, signIn, test, widgetCard } from './fixtures';

/** Waits for the dashboard to be saved (edits are saved after a short pause). */
const saved = (page: Page) =>
  page.waitForResponse((r) => r.request().method() === 'PUT' && /\/screens\/\d+\/dashboard$/.test(r.url()));

test('a maximized chart shows its records, filtered by a clicked slice', async ({ page }) => {
  await signIn(page, 'u-alex');
  await widgetCard(page, 'customers-by-segment').getByRole('button', { name: 'Maximize' }).click();

  const max = page.locator('#maximized');
  await expect(max.locator('#maximized-visual-loading, #maximized-visual-error')).toHaveCount(0);
  await expect(max.locator('#maximized-visual svg').first()).toBeVisible();
  await expect(max.locator('#maximized-records tbody tr').first()).toBeVisible();
  const all = await max.locator('#maximized-records tbody tr').count();

  const slice = max.locator('#maximized-visual .legend-row').first();
  const label = (await slice.innerText()).split('\n')[0].trim();
  await slice.click();
  await expect(max.locator('#maximized-category')).toContainText(label);
  await expect(max.locator('#maximized-records tbody tr').first()).toBeVisible();

  await max.getByRole('button', { name: 'Clear filter' }).click();
  await expect(max.locator('#maximized-category')).toHaveCount(0);
  await expect(max.locator('#maximized-records tbody tr')).toHaveCount(all);

  await page.keyboard.press('Escape');
  await expect(page.locator('#maximized')).toHaveCount(0);
});

test('"Show as" draws another visual, kept after a reload, and back to the default', async ({ page }) => {
  await signIn(page, 'u-alex');
  const card = widgetCard(page, 'customers-by-segment');
  const defaultVisual = await card.getAttribute('data-visual');

  const showAs = async (pick: (items: ReturnType<Page['getByRole']>) => ReturnType<Page['getByRole']>) => {
    await card.getByRole('button', { name: 'Widget menu' }).click();
    await page.getByRole('menuitem', { name: 'Show as' }).hover();
    const items = page.locator('[id$="-show-as"]').getByRole('menuitem');
    await expect(items.first()).toBeVisible();
    const save = saved(page);
    await pick(items).click();
    await save;
  };

  // Any visual but the default.
  await showAs((items) => items.filter({ hasNotText: 'default' }).first());
  await expect(card).not.toHaveAttribute('data-visual', defaultVisual ?? '');
  await expectWidgetsDrawn(card);
  const chosen = await card.getAttribute('data-visual');

  await page.reload();
  await expect(card).toHaveAttribute('data-visual', chosen ?? '');
  await expectWidgetsDrawn(card);

  await showAs((items) => items.filter({ hasText: 'default' }));
  await expect(card).toHaveAttribute('data-visual', defaultVisual ?? '');
  await expectWidgetsDrawn(card);
});

test('a table sorts by a clicked column, both ways', async ({ page }) => {
  await signIn(page, 'u-alex');
  const table = widgetCard(page, 'top-customers');
  const firstRow = () => table.locator('tbody tr').first().innerText();
  await expect(table.locator('tbody tr').first()).toBeVisible();

  const sort = table.locator('thead').getByRole('button', { name: /^Sort by / }).first();
  await sort.click();
  await expect(sort).toHaveAttribute('data-active', 'true');
  const ascending = await firstRow();
  await sort.click();
  await expect.poll(firstRow).not.toEqual(ascending);
});

test('an admin opens the widget editor, which previews the widget, and leaves it unchanged', async ({ page }) => {
  await signIn(page, 'u-admin');
  await widgetCard(page, 'customers-by-segment').getByRole('button', { name: 'Widget menu' }).click();
  await page.getByRole('menuitem', { name: 'Edit widget' }).click();

  const editor = page.locator('#editor-page');
  await expect(editor).toBeVisible();
  await expect(editor.locator('#editor-preview-body svg').first()).toBeVisible();
  await expect(editor.locator('#editor-data-result')).toBeVisible();
  await expect(editor.getByRole('button', { name: 'Save changes' })).toBeDisabled();

  // A change can be undone; nothing is saved.
  const title = editor.locator('#editor-title');
  const original = await title.inputValue();
  await title.fill(`${original} (edited)`);
  await expect(editor.locator('#editor-preview')).toContainText(`${original} (edited)`);
  await expect(editor.getByRole('button', { name: 'Save changes' })).toBeEnabled();
  await editor.getByRole('button', { name: 'Undo changes' }).click();
  await expect(title).toHaveValue(original);

  await editor.getByRole('button', { name: 'Back to dashboard' }).click();
  await expect(page.locator('#dashboard-grid')).toBeVisible();
  await expect(widgetCard(page, 'customers-by-segment')).toContainText(original);
});
