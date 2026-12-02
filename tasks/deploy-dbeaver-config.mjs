// Reuse the existing package's variables.dbeaver YAML with the current Next bundle workflow.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const uds = process.env.UDS_CLI || 'uds';
const file = process.argv[2];
if (!file) throw new Error('Pass the existing non-secret uds-config.yaml path');
const names = ['DOMAIN', 'USE_UDS_TRUST_BUNDLE', 'DATASOURCE_CONNECTIONS', 'DB_NETWORK_POLICIES', 'KEYCLOAK_APP_GROUPS', 'ADDITIONAL_NETWORK_ALLOW'];
// Secret provisioning belongs to the separately deployed external-secrets adapter.
const externalSecretsNames = ['EXTERNAL_SECRETS_IRSA_ARN', 'EXTERNAL_SECRETS_AWS_REGION', 'EXTERNAL_SECRETS_SERVICE_ACCOUNT_NAME', 'RDS_SECRET_NAME', 'DB_SECRET'];
let config;
try {
  config = JSON.parse(execFileSync(uds, ['zarf', 'tools', 'yq', '-o=json', '.variables.dbeaver', file], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 30000 }));
} catch { throw new Error('Cannot read the DBeaver variable block; configuration contents suppressed'); }
if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('Expected variables.dbeaver in the supplied YAML config');
if (Object.keys(config).some(k => !names.includes(k) && !externalSecretsNames.includes(k))) throw new Error('Unsupported variable in variables.dbeaver');
config = Object.fromEntries(Object.entries(config).filter(([k]) => names.includes(k)));
if (Object.values(config).some(v => typeof v !== 'string')) throw new Error('DBeaver Zarf variable values must be strings, including YAML maps/lists');
if (config.DATASOURCE_CONNECTIONS && config.DB_NETWORK_POLICIES) {
  let connections, policies;
  try {
    ({ connections, policies } = JSON.parse(execFileSync(uds, ['zarf', 'tools', 'yq', '-o=json', '{"connections": (.DATASOURCE_CONNECTIONS | from_yaml), "policies": (.DB_NETWORK_POLICIES | from_yaml)}', '-'], {
      input: JSON.stringify(config), encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], timeout: 30000,
    })));
  } catch { throw new Error('Cannot parse connection/network maps; configuration contents suppressed'); }
  let inferredTLS = false;
  for (const connection of Object.values(connections ?? {})) {
    const cfg = connection.configuration;
    if (connection.provider !== 'postgresql' || connection.driver !== 'postgres-jdbc' || !cfg
      || cfg.protocol === 'tcps' || cfg.properties?.sslmode !== undefined) continue;
    const requiresTLS = Object.values(policies ?? {}).some(policy =>
      policy.remoteProtocol === 'TLS' && policy.remoteHost === cfg.host && String(policy.port) === String(cfg.port));
    if (!requiresTLS) continue;
    cfg.properties = { ...cfg.properties, sslmode: 'verify-full' };
    inferredTLS = true;
  }
  if (inferredTLS) {
    config.DATASOURCE_CONNECTIONS = JSON.stringify(connections);
    config.USE_UDS_TRUST_BUNDLE ??= 'true';
  }
}
const hclString = value => JSON.stringify(value).replaceAll('${', '$${').replaceAll('%{', '%%{');
const hcl = 'variables = {\n' + Object.entries(config).map(([k, v]) => `  ${k} = ${hclString(v)}`).join('\n') + '\n}\n';
const work = mkdtempSync(join(tmpdir(), 'dbgate-consumer-config-'));
try {
  const converted = join(work, 'config.uds.hcl');
  writeFileSync(converted, hcl, { mode: 0o600 });
  const result = spawnSync(uds, ['run', 'deploy:test-bundle', '--with', `next_config=${converted}`, '--no-progress'], { stdio: 'inherit' });
  process.exitCode = result.status ?? 1;
} finally { rmSync(work, { recursive: true, force: true }); }
