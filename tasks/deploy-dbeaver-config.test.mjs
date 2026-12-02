import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const adapter = fileURLToPath(new URL('./deploy-dbeaver-config.mjs', import.meta.url));
const realCLI = process.env.UDS_CLI || 'uds';
const connection = {
  provider: 'postgresql', driver: 'postgres-jdbc', name: 'Synthetic RDS', readOnly: false,
  configuration: { host: 'postgres.example.invalid', port: '5432', database: 'synthetic' },
  credentials: { secretName: 'db-credentials', usernameKey: 'username', passwordKey: 'password' },
};
const policy = { remoteHost: 'postgres.example.invalid', port: 5432, remoteProtocol: 'TLS' };
const variables = (c = connection, p = policy) => ({
  DOMAIN: 'example.invalid', KEYCLOAK_APP_GROUPS: '["/UDS Core/Admin","/dev/synthetic-dba"]',
  DATASOURCE_CONNECTIONS: JSON.stringify({ synthetic: c }), DB_NETWORK_POLICIES: JSON.stringify({ rds: p }),
});

function run(config) {
  const work = mkdtempSync(join(tmpdir(), 'dbgate-adapter-test-'));
  try {
    const input = join(work, 'config.yaml');
    const capture = join(work, 'captured.json');
    const cli = join(work, 'uds-test.mjs');
    writeFileSync(input, JSON.stringify({ variables: { dbeaver: config } }));
    // Use the real YAML parser, but intercept deployment so tests never contact a cluster.
    writeFileSync(cli, `#!${process.execPath}
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
const args = process.argv.slice(2);
if (args[0] === 'zarf') {
  process.exit(spawnSync(process.env.ADAPTER_REAL_CLI, args, { stdio: 'inherit' }).status ?? 1);
}
assert.deepEqual(args.slice(0, 2), ['run', 'deploy:test-bundle']);
const path = args.find(a => a.startsWith('next_config=')).slice('next_config='.length);
writeFileSync(process.env.ADAPTER_CAPTURE, JSON.stringify({ path, mode: statSync(path).mode & 0o777, hcl: readFileSync(path, 'utf8') }));
`, { mode: 0o700 });
    const result = spawnSync(process.execPath, [adapter, input], {
      encoding: 'utf8', env: { ...process.env,
        UDS_CLI: cli, ADAPTER_REAL_CLI: realCLI, ADAPTER_CAPTURE: capture },
    });
    const output = existsSync(capture) ? JSON.parse(readFileSync(capture, 'utf8')) : null;
    if (!output) return { ...result, converted: null };
    assert.equal(output.mode, 0o600);
    assert.equal(existsSync(output.path), false, 'temporary consumer config must be removed');
    const converted = Object.fromEntries([...output.hcl.matchAll(/^  ([A-Z_]+) = (".*")$/gm)]
      .map(([, name, value]) => [name, JSON.parse(value)]));
    return { ...result, converted };
  } finally { rmSync(work, { recursive: true, force: true }); }
}

test('converts the RDS TLS requirement and excludes legacy secret-provisioning variables', () => {
  const input = variables();
  for (const name of ['EXTERNAL_SECRETS_IRSA_ARN', 'EXTERNAL_SECRETS_AWS_REGION', 'EXTERNAL_SECRETS_SERVICE_ACCOUNT_NAME', 'RDS_SECRET_NAME', 'DB_SECRET']) {
    input[name] = 'synthetic-external-adapter-setting';
  }
  const result = run(input);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.converted.DATASOURCE_CONNECTIONS), {
    synthetic: { ...connection, configuration: { ...connection.configuration, properties: { sslmode: 'verify-full' } } },
  });
  assert.deepEqual(result.converted, { ...variables(), DATASOURCE_CONNECTIONS: result.converted.DATASOURCE_CONNECTIONS, USE_UDS_TRUST_BUNDLE: 'true' });
});

test('preserves the existing local PostgreSQL/Oracle dev-bundle configuration exactly', () => {
  const fixture = fileURLToPath(new URL('../tests/uds-config.yaml', import.meta.url));
  const parsed = spawnSync(realCLI, ['zarf', 'tools', 'yq', '-o=json', '.variables.dbeaver', fixture], { encoding: 'utf8' });
  assert.equal(parsed.status, 0, parsed.stderr);
  const original = JSON.parse(parsed.stdout);
  const result = run(original);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(result.converted, original);
});

test('preserves Oracle TCPS configuration', () => {
  const oracle = { ...connection, provider: 'oracle', driver: 'oracle_thin',
    configuration: { ...connection.configuration, host: 'oracle.example.invalid', port: '2484', protocol: 'tcps' } };
  const input = { ...variables(oracle, { ...policy, remoteHost: 'oracle.example.invalid', port: 2484 }), USE_UDS_TRUST_BUNDLE: 'true' };
  const result = run(input);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(result.converted, input);
});

for (const [name, mismatch] of [['host', { remoteHost: 'other.example.invalid' }], ['port', { port: 6432 }], ['protocol', { remoteProtocol: 'TCP' }]]) {
  test(`does not infer TLS from an unrelated ${name}`, () => {
    const input = variables(connection, { ...policy, ...mismatch });
    const result = run(input);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(result.converted, input);
  });
}

for (const sslmode of ['disable', 'verify-full']) {
  test(`preserves explicit PostgreSQL sslmode=${sslmode}`, () => {
    const input = { ...variables({ ...connection, configuration: { ...connection.configuration, properties: { sslmode } } }), USE_UDS_TRUST_BUNDLE: 'true' };
    const result = run(input);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(result.converted, input);
  });
}

test('preserves an explicit upstream CA choice when inferring TLS', () => {
  const result = run({ ...variables(), USE_UDS_TRUST_BUNDLE: 'false' });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.converted.USE_UDS_TRUST_BUNDLE, 'false');
  assert.equal(JSON.parse(result.converted.DATASOURCE_CONNECTIONS).synthetic.configuration.properties.sslmode, 'verify-full');
});

test('rejects unknown variables without deploying or printing their values', () => {
  const result = run({ ...variables(), UNKNOWN: 'synthetic-do-not-print' });
  assert.notEqual(result.status, 0);
  assert.equal(result.converted, null);
  assert.match(result.stderr, /Unsupported variable/);
  assert.doesNotMatch(result.stderr + result.stdout, /synthetic-do-not-print/);
});

test('suppresses malformed YAML contents without deploying', () => {
  const result = run({ ...variables(), DATASOURCE_CONNECTIONS: 'synthetic-do-not-print: [invalid' });
  assert.notEqual(result.status, 0);
  assert.equal(result.converted, null);
  assert.match(result.stderr, /Cannot parse connection\/network maps/);
  assert.doesNotMatch(result.stderr + result.stdout, /synthetic-do-not-print/);
});
