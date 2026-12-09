import { defineConfig, devices } from '@playwright/test'

/**
 * Browser-level tests.
 *
 * These run against the *production build*, served by scripts/serve-dist.mjs
 * with the same headers Netlify sends — so the Content-Security-Policy, the
 * render worker and the real CSS engine are all part of what is tested. The
 * unit tests cannot see any of the three: jsdom has no layout, no workers and
 * no CSP, which is how four `position:fixed` bypasses and a `<style>` leak got
 * past them.
 *
 * Run `yarn generate` first; `yarn test:browser` does not build.
 *
 * To run the same tests against a deployed site — a Netlify deploy preview is
 * the place the real headers can be checked before production — set
 * PLAYWRIGHT_BASE_URL and no local server is started:
 *
 *   PLAYWRIGHT_BASE_URL=https://deploy-preview-12--example.netlify.app yarn test:browser
 */
// Not Vite's default preview port (4173): other projects on the same machine
// use that one, and a test run that reached someone else's server would fail
// in ways that look like a broken build. PLAYWRIGHT_PORT overrides it.
const PORT = Number(process.env.PLAYWRIGHT_PORT ?? 4317)
const REMOTE = process.env.PLAYWRIGHT_BASE_URL

export default defineConfig({
  testDir: 'tests/browser',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: REMOTE ?? `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: REMOTE
    ? undefined
    : {
        command: `node scripts/serve-dist.mjs ${PORT}`,
        url: `http://localhost:${PORT}`,
        // Always start our own server. Reusing whatever answers on the port
        // is how a run once tested another project's app; if the port is
        // taken, Playwright now stops with a clear error instead.
        reuseExistingServer: false,
      },
})
