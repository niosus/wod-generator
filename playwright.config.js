// End-to-end tests run against the BUILT site (vite build + vite preview),
// Chromium only. See e2e/README.md for how to run and update screenshots.
import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const isCI = !!process.env.CI;

export default defineConfig({
  testDir: './e2e',
  // Screenshots are only compared on Linux (CI / Playwright Docker image), so
  // font rendering differences on macOS/Windows can never cause flakes.
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFilePath}/{arg}{ext}',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: 0,
  workers: isCI ? 2 : undefined,
  timeout: 30_000,
  reporter: isCI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  expect: {
    timeout: 7_000,
    toHaveScreenshot: { animations: 'disabled', caret: 'hide', scale: 'css', maxDiffPixelRatio: 0 }
  },
  use: {
    // vite.config.js uses a relative base ('./'), so the app works at any
    // path; preview serves it at the root.
    baseURL: `http://localhost:${PORT}/`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    timezoneId: 'UTC',
    locale: 'en-US'
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } }
  ],
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !isCI,
    timeout: 120_000
  }
});
