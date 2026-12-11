import { defineConfig } from '@playwright/test';

const port = 4177;

export default defineConfig({
  testDir: './tests/frontend',
  fullyParallel: true,
  workers: 2,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    channel: process.env.BBS_BROWSER_CHANNEL || undefined,
    reducedMotion: 'reduce',
    screenshot: 'only-on-failure',
    trace: 'off',
    video: 'off',
  },
  webServer: {
    command: `npm run preview --workspace client -- --host 127.0.0.1 --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}`,
  },
});
