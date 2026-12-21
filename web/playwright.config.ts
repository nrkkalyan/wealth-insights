import { defineConfig, devices } from '@playwright/test';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// End-to-end tests: a real browser against the real app, started by Playwright on ports of its own (so a copy of the
// app already running on 8080 / 5173 is left alone), with a fresh in-memory H2 database and the mock data, so every
// run starts clean. Two ways to start the app:
//   - npm run e2e (development): the API from source (mvnw spring-boot:run) on API_PORT, and the Vite dev server on
//     WEB_PORT sending /api to it. The first run compiles the API, so it takes a while.
//   - mvn verify -Pe2e: the packaged jar (E2E_API_JAR), which serves the UI and the API together on API_PORT. The
//     api module's e2e profile sets E2E_API_JAR and E2E_JAVA.
// `npm run e2e:ui` runs them in Playwright's UI.
const API_PORT = Number(process.env.E2E_API_PORT ?? 18080);
const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 5199);
const JAR = process.env.E2E_API_JAR;
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const mvnw = `"${join(ROOT, process.platform === 'win32' ? 'mvnw.cmd' : 'mvnw')}"`;

/**
 * The API's settings for a test run: its port, a fresh in-memory H2 database (in its MSSQLServer mode, as in
 * application-local.yml) with the mock data, widget admin on, no AI endpoint.
 */
const apiEnv = {
  SERVER_PORT: String(API_PORT),
  SPRING_DATASOURCE_URL: 'jdbc:h2:mem:omega-e2e;DB_CLOSE_DELAY=-1;MODE=MSSQLServer;DATABASE_TO_UPPER=FALSE;CASE_INSENSITIVE_IDENTIFIERS=TRUE',
  SPRING_LIQUIBASE_CONTEXTS: 'mock',
  OMEGA_WIDGETS_ADMINENABLED: 'true',
  OMEGA_CHAT_ASSISTANT_URL: '',
};

const api = {
  name: 'API',
  url: `http://localhost:${API_PORT}/api/settings`,
  reuseExistingServer: false,
  stdout: 'ignore' as const,
  stderr: 'pipe' as const,
  env: apiEnv,
};

export default defineConfig({
  testDir: './e2e',
  // The tests share one database, and some change dashboards: one at a time keeps them independent of each other.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  // No retries: a test that failed halfway may leave its screens or widgets behind, so a retry against the same
  // database would fail for another reason (or pass by luck). Fix flaky tests instead.
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${JAR ? API_PORT : WEB_PORT}`,
    viewport: { width: 1600, height: 1000 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1600, height: 1000 } } }],
  webServer: JAR
    ? [{ ...api, command: `"${process.env.E2E_JAVA ?? 'java'}" -jar "${JAR}"`, timeout: 120_000 }]
    : [
        { ...api, command: `${mvnw} -q -pl api -am compile spring-boot:run`, cwd: ROOT, timeout: 300_000 },
        {
          name: 'Web',
          command: `npm run dev -- --port ${WEB_PORT} --strictPort`,
          url: `http://localhost:${WEB_PORT}`,
          timeout: 60_000,
          reuseExistingServer: false,
          env: { API_URL: `http://localhost:${API_PORT}` },
        },
      ],
});
