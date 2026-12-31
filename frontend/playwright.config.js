import { defineConfig } from '@playwright/test';
import { env } from 'node:process';
const baseURL = 'http://127.0.0.1:4173';
const target = 'http://127.0.0.1:5017';
export default defineConfig({
  testDir: './e2e',
  workers: 1,
  timeout: 45000,
  use: {
    baseURL,
    launchOptions: { executablePath: env.CHROMIUM_PATH || undefined },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
      command: 'node ../test/server.js',
      env: { DEMO_PORT: '5017' },
      url: target + '/api/health',
      timeout: 90000,
    },
    {
      gracefulShutdown: { signal: 'SIGINT', timeout: 5000 },
      command:
        'node node_modules/vite/bin/vite.js preview --bypass-lock --host 127.0.0.1 --port 4173 --strictPort',
      env: { API_PROXY_TARGET: target },
      url: baseURL,
    },
  ],
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    {
      name: 'mobile',
      use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
    },
  ],
});
