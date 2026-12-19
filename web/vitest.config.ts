import { defineConfig } from 'vitest/config';

// Unit tests for the page's own logic (formatting, visual rules, builder drafts, the dashboard store). They run in
// Node without a browser; the end-to-end tests in e2e/ (Playwright) cover the pages themselves.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
