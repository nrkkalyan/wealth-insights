// Signing in, the dashboard a business user starts with, and reading data from it: details behind a chart and
// record views. Read-only: u-alex's dashboard is not changed here.
import { expect, expectWidgetsDrawn, signIn, test, widgetCard } from './fixtures';

test('an unknown user is told so on the login page', async ({ page }) => {
  await page.goto('/');
  await page.locator('#login-user-id').fill('u-nobody');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.locator('#login-error')).toBeVisible();
  await expect(page.locator('#screen-tabs')).toHaveCount(0);
});

test('a business user sees their dashboard with every widget drawn', async ({ page }) => {
  await signIn(page, 'u-alex');
  await expect(page.locator('#app-header-user')).toContainText('Alex Morgan');
  await expect(page.locator('#app-title')).toContainText("Alex's dashboard");
  await expect(page.locator('#screen-tabs-list').getByRole('tab')).toHaveCount(1);
  // u-alex starts with the 8 widgets of their role (mock/app-user-default-widget-mock-data.sql).
  expect(await expectWidgetsDrawn(page.locator('#dashboard-grid'))).toBe(8);
});

test('clicking a slice shows the records behind it', async ({ page }) => {
  await signIn(page, 'u-alex');
  const card = widgetCard(page, 'customers-by-segment');
  await expect(card).toHaveCount(1);
  const firstSlice = card.locator('.legend-row').first();
  const label = (await firstSlice.innerText()).split('\n')[0].trim();
  await firstSlice.click();

  const drawer = page.locator('#details-drawer');
  await expect(drawer.locator('#details-category')).toContainText(label);
  await expect(drawer.locator('#details-table-grid tbody tr').first()).toBeVisible();
});

test('a customer row opens the customer record, and its account rows link on', async ({ page }) => {
  await signIn(page, 'u-alex');
  // Customer and account tables open a record from anywhere on a row (column_set.row_link_view).
  await widgetCard(page, 'top-customers').locator('tbody tr').first().click();

  const record = page.locator('#record-drawer');
  await expect(record.locator('#record-entity')).toHaveText('Customer');
  await expect(record.locator('[id^="record-section-"]').first()).toBeVisible();
  await expect(record.locator('#record-loading')).toHaveCount(0);
  await expect(record.locator('#record-error')).toHaveCount(0);

  // The accounts section links each account to its own record; Back returns to the customer.
  await record.locator('#record-section-accounts tbody tr').first().click();
  await expect(record.locator('#record-entity')).toHaveText('Account');
  await record.getByRole('button', { name: 'Back' }).click();
  await expect(record.locator('#record-entity')).toHaveText('Customer');
});

test('when the session ends on the server, the next request shows the login page', async ({ page, problems }) => {
  await signIn(page, 'u-alex');
  // As if the session timed out: the browser no longer has a valid session cookie.
  await page.context().clearCookies();
  await widgetCard(page, 'total-aum').getByRole('button', { name: 'Widget menu' }).click();
  await page.getByRole('menuitem', { name: 'Refresh' }).click();
  await expect(page.locator('#login-page')).toBeVisible();
  // The refreshed widget was answered 401 (expected here); nothing else may have been asked for after that.
  expect(problems.api.every((p) => p.endsWith('-> 401'))).toBe(true);
  expect(problems.api.length).toBeGreaterThan(0);
  problems.api.length = 0;

  await page.locator('#login-user-id').fill('u-alex');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.locator('#dashboard-grid .widget-card')).toHaveCount(8);
  expect(await expectWidgetsDrawn(page.locator('#dashboard-grid'))).toBe(8);
});

test('signing out returns to the login page, and the next user sees their own dashboard', async ({ page }) => {
  await signIn(page, 'u-alex');
  await page.locator('#app-header-user-button').click();
  // Nothing is asked of the API after signing out (the fixture fails the test on any 401 here).
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page.locator('#login-page')).toBeVisible();

  // Without reloading the page: what u-alex loaded was forgotten, so u-sam's own widgets load.
  await page.locator('#login-user-id').fill('u-sam');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.locator('#app-header-user')).toContainText('Sam Patel');
  // u-sam starts with the 7 widgets of their role.
  expect(await expectWidgetsDrawn(page.locator('#dashboard-grid'))).toBe(7);

  await page.reload();
  await expect(page.locator('#app-header-user')).toContainText('Sam Patel');
});
