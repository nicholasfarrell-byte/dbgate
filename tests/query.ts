import { Page } from '@playwright/test';
import { expect } from './fixtures';

export async function openEditor(page: Page, name: string, schema?: string) {
  const connections = page.getByTestId('ConnectionList_container');
  await connections.getByText(name, { exact: false }).first().click();
  // DbGate lists Oracle schemas before opening an editor when no schema is preselected.
  if (schema) await connections.getByText(schema, { exact: true }).click();
  await expect(page.getByTestId('SqlObjectList_container')).toBeVisible({ timeout: 60000 });
  await page.getByTestId('TabsPanel_buttonNewObject').click();
  await page.getByTestId('NewObjectModal_query').click();
}

export async function query(page: Page, conid: string, sql: string, result: string) {
  const editor = page.locator('.ace_editor:visible:not(.ace_autocomplete)').last();
  await editor.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.insertText(sql);
  await expect(editor.locator('.ace_text-layer')).toContainText(sql);
  const created = sql.startsWith('SELECT 1') ? page.waitForRequest('**/sessions/create') : null;
  const execute = page.getByTestId('QueryTab_executeButton');
  await expect(execute).not.toHaveClass(/disabled/);
  await execute.click();
  // The first query creates a session; later queries reuse it. Check the initial identity separately.
  if (created) expect((await created).postDataJSON().conid).toBe(conid);
  await expect(page.locator('table').getByText(result, { exact: true }).first()).toBeVisible({ timeout: 60000 });
  await expect(execute).not.toHaveClass(/disabled/);
}
