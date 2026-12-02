import { test as base, Page } from '@playwright/test';

export async function authenticate(page: Page) {
  const user = process.env.DBGATE_TEST_USER;
  const password = process.env.DBGATE_TEST_PASSWORD;
  if (!user || !password) throw new Error('Set DBGATE_TEST_USER and DBGATE_TEST_PASSWORD for the existing synthetic UDS user');
  // Suppress browser call logs on failure because form actions can contain credentials.
  try {
    await page.goto('/');
    await page.getByLabel('Username or email').waitFor();
    // Playwright HTML step titles expose fill() arguments even with tracing disabled.
    // evaluate() has a constant step title; traces and saved storage remain disabled.
    await page.evaluate(({ user, password }) => {
      for (const [id, value] of [['username', user], ['password', password]]) {
        const input = document.getElementById(id) as HTMLInputElement;
        input.value = value;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }, { user, password });
    await page.getByRole('button', { name: /^sign in$/i }).click();
    await page.waitForURL(/\/(#\/)?$/, { timeout: 60000 });
  } catch {
    throw new Error('UDS authentication failed; details suppressed to protect credentials');
  }
}

// Fresh authentication per journey avoids persisted cookies and cross-engine browser state.
export const test = base.extend({
  page: async ({ page }, use) => {
    await authenticate(page);
    await use(page);
  },
});
export { expect } from '@playwright/test';
