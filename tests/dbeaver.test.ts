import { test } from './fixtures';
import { openEditor, query } from './query';

test('connect to the example db and execute query', async ({ page }) => {
  await openEditor(page, 'Example DB');
  await query(page, 'example-database-connection', 'SELECT 1;', '1');
});

test('connect to Oracle DB Free and execute query', async ({ page }) => {
  await openEditor(page, 'Oracle DB Free', 'SYSTEM');
  await query(page, 'oracle-db-connection', 'SELECT 1 FROM DUAL;', '1');
  await query(page, 'oracle-db-connection', "SELECT SYS_CONTEXT('USERENV', 'CON_NAME') FROM DUAL;", 'FREEPDB1');
  await query(page, 'oracle-db-connection', 'SELECT STATUS FROM V$INSTANCE;', 'OPEN');
});
