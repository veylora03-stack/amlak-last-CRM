import path from 'path';
import { defineConfig, devices } from '@playwright/test';

// Locally prefer the system-installed Chrome (avoids downloading Chrome for
// Testing, which is blocked on some networks); on CI use Playwright's bundled
// Chromium (installed via `npx playwright install --with-deps chromium`).
const browserChannel = process.env.CI ? undefined : 'chrome';

/**
 * Playwright E2E Configuration for CRM v1.1
 * - Runs on production build
 * - Desktop + Mobile projects
 * - Screenshot on failure
 * - Trace on failure
 * - Video only on retry
 */
export default defineConfig({
  // Test directory
  testDir: './tests/e2e',

  // Test patterns
  testMatch: '**/*.spec.ts',

  // Full timeout per test (E2E tests can be slow)
  timeout: 60_000,

  // Expect timeout
  expect: {
    timeout: 10_000,
  },

  // Full timeout for the entire test run (generous — CI runners are slower)
  globalTimeout: 900_000,

  // Fail build on CI if you accidentally left test.only
  forbidOnly: !!process.env.CI,

  // Retry failed tests once on CI
  retries: process.env.CI ? 1 : 0,

  // Parallel execution
  workers: process.env.CI ? 1 : 2,

  // Reporter
  reporter: [
    ['list'],
    ['html', { outputFolder: 'tests/e2e-report', open: 'never' }],
    ['json', { outputFile: 'tests/e2e-results.json' }],
  ],

  // Shared settings for all projects
  use: {
    // Base URL — production build
    baseURL: 'http://localhost:3000',

    // Collect trace on failure (first retry)
    trace: 'on-first-retry',

    // Screenshot on failure
    screenshot: 'only-on-failure',

    // Video only on retry (saves disk)
    video: 'on-first-retry',

    // Action timeout
    actionTimeout: 15_000,

    // Navigation timeout
    navigationTimeout: 30_000,

    // Locale and timezone matching the app (Persian)
    locale: 'fa-IR',
    timezoneId: 'Asia/Tehran',
  },

  // Projects
  projects: [
    {
      name: 'desktop-chrome',
      use: {
        ...devices['Desktop Chrome'],
        channel: browserChannel,
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: 'mobile-chrome',
      use: {
        // Mobile Chrome emulation (Pixel 5 viewport) — avoids WebKit dependency
        channel: browserChannel,
        viewport: { width: 393, height: 851 },
        userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
        hasTouch: true,
        isMobile: true,
        deviceScaleFactor: 2.625,
      },
    },
  ],

  // Web server — start production build with E2E_TEST=true to skip rate limiting
  // Production behavior is unchanged (5/15min auth, 300/1min general) — the E2E_TEST
  // flag is only set for the test server process started by Playwright
  webServer: {
    // Run the standalone production server with Node directly (bun is not
    // required — server.js is plain Node). E2E_TEST=true skips rate limiting.
    command: process.platform === 'win32' ? 'node.exe .next/standalone/server.js' : 'node .next/standalone/server.js',
    env: {
      // Skip auth rate limiting for the test server only
      E2E_TEST: 'true',
      // Pin the port — the parent shell may export a different PORT
      PORT: '3000',
      // Point the server at a dedicated e2e database (never the real custom.db).
      // An absolute path is required: Prisma resolves relative file: URLs
      // against the bundled schema dir inside .next/standalone, not CWD.
      DATABASE_URL:
        process.env.DATABASE_URL ??
        `file:${path.resolve(__dirname, 'db/e2e-test.db').replace(/\\/g, '/')}`,
      // Uploads go to a stable path outside the build (matching production).
      UPLOADS_DIR: path.resolve(__dirname, 'data/uploads'),
    },
    port: 3000,
    timeout: 120_000,
    reuseExistingServer: !process.env.CI,
  },
});
