import { defineConfig, devices } from '@playwright/test';

export const playwrightDir = '.playwright';
export default defineConfig({
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  timeout: 180000,
  reporter: [
    ['html', { outputFolder: `${playwrightDir}/reports`, open: 'never' }],
    ['json', { outputFile: `${playwrightDir}/reports/test-results.json` }],
    ['list'],
  ],
  outputDir: `${playwrightDir}/output`,
  use: {
    baseURL: process.env.BASE_URL || 'https://dbeaver-dev-appteam1.admin.uds.dev',
    // Local gateway CA only. Database TLS is checked by the deployed application.
    ignoreHTTPSErrors: true,
    // Credentials and reusable cookies must never be written to traces or storageState.
    trace: 'off',
  },
  projects: [
    { name: 'setup', testMatch: /.*\.setup\.ts/ },
    ...['Desktop Chrome', 'Desktop Firefox'].map(p => ({
      name: devices[p].defaultBrowserType,
      dependencies: ['setup'],
      use: { ...devices[p] },
    })),
  ],
});
