import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

// Renders the link preview apps/web/public/og-image.png (T-82): pnpm --filter e2e og-image.
// CHROMIUM_PATH points to another Chromium, e.g. the pre-installed one of a cloud session.
export default defineConfig({
  ...base,
  testDir: './og-image',
  retries: 0,
  reporter: 'list',
  projects: [
    {
      name: 'og-image',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: process.env.CHROMIUM_PATH
          ? { executablePath: process.env.CHROMIUM_PATH }
          : {},
      },
    },
  ],
});
