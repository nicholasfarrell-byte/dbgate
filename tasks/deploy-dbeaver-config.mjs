// Reuse the existing package's variables.dbeaver YAML with the current Next bundle workflow.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const uds = process.env.UDS_CLI || 'uds';
const file = process.argv[2];
if (!file) throw new Error('Pass the existing non-secret uds-config.yaml path');
const names = ['DOMAIN', 'USE_UDS_TRUST_BUNDLE', 'DATASOURCE_CONNECTIONS', 'DB_NETWORK_POLICIES', 'KEYCLOAK_APP_GROUPS', 'ADDITIONAL_NETWORK_ALLOW'];
let config;
try {
  config = JSON.parse(execFileSync(uds, ['zarf', 'tools', 'yq', '-o=json', '.variables.dbeaver', file], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 30000 }));
} catch { throw new Error('Cannot read the DBeaver variable block; configuration contents suppressed'); }
if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('Expected variables.dbeaver in the supplied YAML config');
if (Object.keys(config).some(k => !names.includes(k))) throw new Error('Unsupported variable in variables.dbeaver');
if (Object.values(config).some(v => typeof v !== 'string')) throw new Error('DBeaver Zarf variable values must be strings, including YAML maps/lists');
const hclString = value => JSON.stringify(value).replaceAll('${', '$${').replaceAll('%{', '%%{');
const hcl = 'variables = {\n' + Object.entries(config).map(([k, v]) => `  ${k} = ${hclString(v)}`).join('\n') + '\n}\n';
const work = mkdtempSync(join(tmpdir(), 'dbgate-consumer-config-'));
try {
  const converted = join(work, 'config.uds.hcl');
  writeFileSync(converted, hcl, { mode: 0o600 });
  const result = spawnSync(uds, ['run', 'deploy:test-bundle', '--with', `next_config=${converted}`, '--no-progress'], { stdio: 'inherit' });
  process.exitCode = result.status ?? 1;
} finally { rmSync(work, { recursive: true, force: true }); }
