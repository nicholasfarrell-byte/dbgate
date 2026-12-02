import { test as setup, expect } from '@playwright/test';
import { authenticate } from './fixtures';

setup('authenticate', async ({ page, context }) => {
  await authenticate(page);
  const cookie = (await context.cookies()).find(c => c.name === 'KEYCLOAK_SESSION');
  expect(cookie).toBeDefined();
  expect(Boolean(cookie?.value)).toBe(true);
  expect(cookie?.domain).toContain('sso.');
  await expect(page).toHaveURL(/\/(#\/)?$/);
});
