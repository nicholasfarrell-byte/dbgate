#!/usr/bin/env bash
set -euo pipefail
uds_cli=${UDS_CLI:-uds}
test_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
expected_ca=$(openssl base64 -A -in "$test_dir/aws-rds-us-gov-west-1-roots.pem")
"$uds_cli" zarf tools kubectl exec -i -n "${TEST_NAMESPACE:-dbeaver-dev-appteam1}" deployment/dbeaver -c dbeaver -- env EXPECTED_TEST_CA="$expected_ca" node <<'JS'
const fs = require('fs');
const { X509Certificate } = require('crypto');
const assert = require('assert/strict');
const certs = text => new Set((text.match(/-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g) || []).map(pem => new X509Certificate(pem).fingerprint256));
const bundle = certs(fs.readFileSync('/etc/uds/ca-bundle.pem', 'utf8'));
const actual = certs(require('tls').getCACertificates().join('\n'));
assert(bundle.size > 0);
assert.deepEqual([...actual].sort(), [...bundle].sort(), 'Node must use exactly the UDS CA set');
const expected = certs(Buffer.from(process.env.EXPECTED_TEST_CA, 'base64').toString());
assert(expected.size > 0);
for (const cert of expected) assert(bundle.has(cert), 'The reference RDS test CA must reach Core trust');
const env = fs.readFileSync('/proc/1/environ', 'utf8').split('\0');
assert(env.includes('NODE_OPTIONS=--use-openssl-ca'));
assert(env.includes('NODE_EXTRA_CA_CERTS=/etc/uds/ca-bundle.pem'));
assert(env.includes('SSL_CERT_FILE=/etc/uds/ca-bundle.pem'));
assert(env.includes('SSL_CERT_DIR=/etc/uds'));
console.log('PASS: Node trust configuration selects exactly the UDS CA set, including the reference RDS roots');
JS
