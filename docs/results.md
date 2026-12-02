# DbGate compatibility results

The package now retains only checks equivalent to `uds-packages/dbeaver` commit
`131c9035b1eccf4e36557c17c83584ae1d36aa02`. Extra security profiles, fixture databases, synthetic
tables, host probes, configuration-parity tests, local runner modes and the per-connection CA Secret
extension were removed. Earlier extra-suite results do not describe the current package.

The existing healthy `k3d-uds` cluster was reused without reset. The final source was built and
deployed on Linux ARM64 with UDS CLI 0.42.0, embedded Zarf 1.0.1, UDS Common 1.34.1 and Core 1.16.0.
The source baseline for this change is DbGate commit `60276f49c5aa7c38fb2052413ac6370d81fd8eaf`.
This is unpublished development work; no release version or external content was changed.

| Command or check | Observed result |
| --- | --- |
| `uds run create-deploy-test-bundle --no-progress` | Passed, exit 0; built Secret bridge, app with SBOM, bundle, deployed and ran all reference-equivalent checks |
| `test:sbom` within that workflow | Passed; scanner-visible Syft package version, PURL and CPE match DbGate 7.3.7 using the copied DBeaver task |
| `test:health-check` | Deployment Available |
| `test:trust-bundle` | Exact Core/Node CA-set equality, original RDS fixture roots, running-process trust configuration passed |
| `test:ingress` | HTTP 200 after redirects |
| `test:ui` | **5 passed, 0 skipped, 0 failed, 0 flaky** in 12.8 seconds: auth setup and the two SQL journeys in Chromium and Firefox |
| `uds zarf tools helm lint charts/dbeaver` | Passed; also passed with enabled trust and the reference connections |
| `uds zarf tools helm lint charts/uds-dbeaver-config` | Passed |
| `uds zarf dev lint . --flavor upstream` | Passed with warnings for the intentionally retained legacy variable interface and tagged image without digest |
| `bash -n tests/trust-bundle/test.sh` | Passed |
| `/tmp/dbgate-tools/node tests/node_modules/typescript/bin/tsc --noEmit -p tests/tsconfig.json --types node,@playwright/test` | Passed with explicit Node ambient types |
| UDS MCP `helm-template` / `zarf-find-images` | Passed; expected chart and CE image rendered |
| UDS MCP `validate-package` | 0 errors, 0 execution errors; 19/23 checks passed, with the same 20 pre-existing warnings across CI/governance/update automation/metrics |
| `git diff --check` | Passed |

Bare `tsc --noEmit -p tests/tsconfig.json` reports missing global Node `process` types because the
byte-identical reference config explicitly selects only Playwright ambient types. The explicit
`--types` command above passed; no dependency or reference-config changes were added for this
standalone check. Playwright's canonical runner passed without that override.

Read-only source/render comparisons confirmed identical six variable names/defaults/patterns,
common values, Playwright lockfiles, public CA fixture, test names and four ordered SQL statements.
Targets and egress match after the documented Oracle inline-to-Secret adaptation. Complete rendered
Package CRs match across three namespaces except the friendly application label. These comparisons
were performed during this change; no additional test files or scenarios are retained.

The deployed application and Package CR are Ready with zero application restarts after the stability
interval. PostgreSQL and Oracle remain Ready with zero database restarts. The removed fixture
namespace is absent, and node DiskPressure is False. Enabled Node trust now selects only Core's CA
set; the former trust init container and per-target CA volumes are gone.

| Local artifact | SHA-256 |
| --- | --- |
| `zarf-package-dbgate-arm64-dev-upstream.tar.zst` | `e86591d89577235dbf712629ba09aa891dad6abf4d43f56a6c409caabf1b8ee8` |
| `zarf-package-dbgate-test-support-arm64-dev.tar.zst` | `068ff3be3fae5b2c48eed321d9c324ee970bba1e078ef9e748d4f6e1a3967d63` |
| `bundle/uds-bundle-dbgate-test-arm64-dev.tar.zst` | `afa48f77ead0f3dae1bf53f8cbb8d4d8552976ce6e318e576f290622a255e804` |

The built app archive contains both expected charts, DbGate CE 7.3.7 and its scan-only SBOM shim.
Local app/support archives are unsigned as confirmed by MCP inspection; the existing test bundle
policies remain unchanged. The bundle was deployed over the prior DbGate experiment, not CloudBeaver.

Workflow evidence is `/tmp/dbgate-parity-workflow.log`; browser reports are retained outside the
source tree at `/tmp/dbgate-parity-browser-reports/`. Secret checks covered source/log/report files
and decoded HTML report members without displaying values. The generic vendor Oracle fixture token
requires assignment-context matching; no credential assignments were found. No SSO or PostgreSQL
password matches were found. The shared setup task's synthetic username was redacted from the retained
log. No reusable browser cookies or traces were written.

Open <https://dbeaver-dev-appteam1.admin.uds.dev> and authenticate through Keycloak. Select Example DB,
or select Oracle DB Free then SYSTEM, open **+ > Query**, and run the reference SQL. Deployment and
rerun commands are in [tests/README.md](../tests/README.md); the check mapping is in
[database-parity.md](database-parity.md).

Only the upstream CE flavor is implemented. Hosted CI, release onboarding, CloudBeaver UI/API/state
and Zarf inventory migration, AMD64 runtime and FIPS validation remain unverified. TLS/TCPS negative
cases and database write denial are outside the DBeaver suite and are no longer claimed as checks of
this package. Oracle inline credentials still require Secret references; no general JDBC-driver or
CloudBeaver workspace compatibility is claimed.
