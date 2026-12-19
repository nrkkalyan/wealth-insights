// Shared by every end-to-end test: a page that fails the test on anything going wrong in the background, and helpers
// to sign in and to check that widgets were drawn.
import { expect, test as base, type Locator, type Page } from '@playwright/test';

/** Problems seen on the page while a test ran; checked when the test ends. */
interface PageProblems {
  console: string[];
  api: string[];
}

export const test = base.extend<{ problems: PageProblems; checkIds: () => Promise<void> }>({
  problems: [
    async ({ page }, use) => {
      const problems: PageProblems = { console: [], api: [] };
      page.on('pageerror', (e) => problems.console.push(`page error: ${e.message}`));
      page.on('console', (m) => {
        // Failed requests are logged by the browser too; the API check below says which ones are wrong.
        if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) problems.console.push(m.text());
      });
      page.on('response', (r) => {
        const url = new URL(r.url());
        if (!url.pathname.startsWith('/api/') || r.status() < 400) return;
        // Before signing in, "who is signed in?" is answered 401: that is how the page knows to show the login.
        if (url.pathname === '/api/session' && r.status() === 401) return;
        problems.api.push(`${r.request().method()} ${url.pathname} -> ${r.status()}`);
      });
      await use(problems);
      expect(problems.console, 'errors in the browser console').toEqual([]);
      expect(problems.api, 'API calls that failed').toEqual([]);
    },
    { auto: true },
  ],

  /** Fails when two elements on the page share an id (every container has a unique id; see ~/.claude/CLAUDE.md). */
  checkIds: [
    async ({ page }, use) => {
      const check = async () => expect(await duplicateIds(page), 'ids used more than once').toEqual([]);
      await use(check);
      if (!page.isClosed()) await check();
    },
    { auto: true },
  ],
});

export { expect };

async function duplicateIds(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const seen = new Map<string, number>();
    for (const el of document.querySelectorAll('[id]')) seen.set(el.id, (seen.get(el.id) ?? 0) + 1);
    return [...seen].filter(([, n]) => n > 1).map(([id, n]) => `${id} (${n}x)`);
  });
}

/** Signs in on the login page and waits for the user's dashboard. */
export async function signIn(page: Page, userId: string) {
  await page.goto('/');
  await page.locator('#login-user-id').fill(userId);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.locator('#screen-tabs')).toBeVisible();
  await expect(page.locator('#dashboard-grid, #dashboard-empty')).toBeVisible();
}

/** What a drawn visual leaves in a widget body: a chart, a table, a KPI tile or a waffle. */
const DRAWN = 'svg, table, .waffle, .treemap, [id$="-kpi"], [id$="-headline"]';

/** Waits until every widget in `scope` has loaded, and checks that none failed and each drew something. */
export async function expectWidgetsDrawn(scope: Locator) {
  await expect(scope.locator('[id$="-body-loading"]')).toHaveCount(0);
  await expect(scope.locator('[id$="-body-error"]'), 'widgets that could not load').toHaveCount(0);
  const bodies = scope.locator('.widget-body');
  const count = await bodies.count();
  expect(count, 'widgets on the screen').toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    const body = bodies.nth(i);
    const id = await body.getAttribute('id');
    await expect(body.locator(DRAWN).first(), `${id} draws its data`).toBeVisible();
  }
  return count;
}

/** The dashboard cards of one widget (by widget id; instance ids end in a random suffix). */
export const widgetCard = (page: Page, widgetId: string) =>
  page.locator(`#dashboard-grid .widget-card[id^="widget-${widgetId}--"]`);
