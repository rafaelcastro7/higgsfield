import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';

// When E2E_LIVE=1, use the already-running dev stack instead of starting fresh servers.
const LIVE = process.env.E2E_LIVE === '1';

const apiPort = LIVE ? Number(process.env.PORT || 8787) : Number(process.env.E2E_API_PORT || 18787);
const webPort = LIVE ? 5173 : Number(process.env.E2E_WEB_PORT || 15173);
// In live mode Vite binds to ::1 (IPv6) so 'localhost' resolves correctly;
// isolated mode explicitly binds --host 127.0.0.1 so IPv4 is fine.
const webHost = LIVE ? 'localhost' : '127.0.0.1';
const dataDir = path.resolve(__dirname, '.e2e-data');

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 120_000,
  // One retry absorbs transient Vite-proxy 502s when the host is under load.
  retries: 1,
  expect: {
    timeout: 10_000,
  },
  reporter: process.env.CI ? 'dot' : 'list',
  use: {
    baseURL: `http://${webHost}:${webPort}`,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: LIVE
    ? undefined
    : [
        {
          command: 'npm --prefix server run start',
          url: `http://127.0.0.1:${apiPort}/api/health`,
          reuseExistingServer: false,
          timeout: 120_000,
          env: {
            PORT: String(apiPort),
            GEN_ENGINE: 'placeholder',
            SPEAK_ENGINE: 'off',
            DATA_DIR: dataDir,
            MEDIA_DIR: path.join(dataDir, 'media'),
            MAX_CONCURRENT_JOBS: '4',
          },
        },
        {
          command: `npm --prefix web run dev -- --host 127.0.0.1 --port ${webPort} --strictPort`,
          url: `http://127.0.0.1:${webPort}`,
          reuseExistingServer: false,
          timeout: 120_000,
          env: {
            VITE_API_TARGET: `http://127.0.0.1:${apiPort}`,
          },
        },
      ],
});
