// The widget catalog: adding and removing widgets, and that the dashboard is saved. Also draws every widget in the
// catalog once, so a broken widget query or visual shows up here. Each test leaves the user's dashboard as it was.
import type { Page } from '@playwright/test';
import { expect, expectWidgetsDrawn, signIn, test, widgetCard } from './fixtures';

/** The header's "Add widget" (an empty screen has one of its own). */
const openCatalog = (page: Page) => page.locator('#app-header').getByRole('button', { name: 'Add widget' }).click();

/** Waits for the dashboard to be saved (edits are saved after a short pause). */
const saved = (page: Page) =>
  page.waitForResponse((r) => r.request().method() === 'PUT' && /\/screens\/\d+\/dashboard$/.test(r.url()));

test('a widget added from the catalog is drawn and kept, and can be removed', async ({ page }) => {
  await signIn(page, 'u-sam');
  const before = await page.locator('#dashboard-grid .widget-card').count();
  await expect(widgetCard(page, 'customer-count')).toHaveCount(0);

  await openCatalog(page);
  const catalog = page.locator('#catalog-drawer');
  await catalog.locator('#catalog-search').fill('number of customers');
  const card = catalog.locator('#catalog-card-customer-count');
  await expect(catalog.locator('[id^="catalog-card-"][id$="-row"]')).toHaveCount(1);
  const save = saved(page);
  await card.getByRole('button', { name: 'Add' }).click();
  await expect(card.getByRole('button', { name: 'Added' })).toBeDisabled();
  await save;
  await page.keyboard.press('Escape');

  await page.reload();
  await expect(widgetCard(page, 'customer-count')).toHaveCount(1);
  await expectWidgetsDrawn(widgetCard(page, 'customer-count'));
  await expect(page.locator('#dashboard-grid .widget-card')).toHaveCount(before + 1);

  const removed = saved(page);
  await widgetCard(page, 'customer-count').getByRole('button', { name: 'Widget menu' }).click();
  await page.getByRole('menuitem', { name: 'Remove from dashboard' }).click();
  await removed;
  await page.reload();
  await expect(page.locator('#dashboard-grid .widget-card')).toHaveCount(before);
  await expect(widgetCard(page, 'customer-count')).toHaveCount(0);
});

test('the catalog filters by entity and search', async ({ page }) => {
  await signIn(page, 'u-sam');
  await openCatalog(page);
  const catalog = page.locator('#catalog-drawer');
  await catalog.locator('#catalog-entity-account').click();
  await expect(catalog.locator('[id^="catalog-group-"]')).toHaveCount(1);
  await expect(catalog.locator('#catalog-group-account')).toBeVisible();
  await catalog.locator('#catalog-search').fill('no widget is called this');
  await expect(catalog.getByText('No widgets match your search.')).toBeVisible();
});

test('every widget in the catalog draws on a dashboard', async ({ page }) => {
  test.slow();
  await signIn(page, 'u-jordan');

  // A screen of its own, deleted at the end, so u-jordan's main screen is not touched.
  await page.getByRole('button', { name: 'New screen' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Every widget');
  await page.getByRole('button', { name: 'Create screen' }).click();
  await expect(page.locator('#dashboard-empty')).toBeVisible();

  await openCatalog(page);
  const catalog = page.locator('#catalog-drawer');
  const addButtons = catalog.getByRole('button', { name: 'Add', exact: true });
  await expect(addButtons.first()).toBeVisible();
  const total = await addButtons.count();
  for (let i = 0; i < total; i++) await addButtons.first().click();
  await expect(addButtons).toHaveCount(0);
  await page.keyboard.press('Escape');

  expect(await expectWidgetsDrawn(page.locator('#dashboard-grid'))).toBe(total);

  await page.getByRole('button', { name: 'Options for Every widget' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Delete screen' }).click();
  await expect(page.locator('#screen-tabs-list').getByRole('tab', { name: 'Every widget' })).toHaveCount(0);
});
