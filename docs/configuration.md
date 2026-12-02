# DBeaver compatibility contract

Baseline: `/Volumes/robot-garden/dbeaver`, remote `https://github.com/uds-packages/dbeaver.git`,
commit `131c9035b1eccf4e36557c17c83584ae1d36aa02`. The source was inspected read-only.

| Existing interface | DbGate behavior |
| --- | --- |
| `DOMAIN` | Same default `uds.dev`; same admin gateway |
| `DATASOURCE_CONNECTIONS` | Same named map and Secret references; translated to DbGate environment configuration |
| `DB_NETWORK_POLICIES` | Same named map; entries wrapped with Egress and `app: dbeaver` |
| `KEYCLOAK_APP_GROUPS` | Same list and default `/UDS Core/Admin` |
| `ADDITIONAL_NETWORK_ALLOW` | Same complete UDS allow-rule list, passed through verbatim |
| `USE_UDS_TRUST_BUNDLE` | Same boolean string and default `false`; enables Core bundle consumption and scoped reload |
| Helm override paths | `dbeaver.config.dataSources.connections`, resources, security contexts, and `uds-dbeaver-config` values retain their names |
| Namespace, labels and resource names | Existing `dbeaver`, `app: dbeaver`, and `uds-package-dbeaver-<namespace>` client identity |
| URL | Existing rule: `dbeaver.admin.<domain>` in namespace `dbeaver`; namespace `dbeaver-dev-appteam1` uses `dbeaver-dev-appteam1.admin.<domain>` |
| Service port | 8978, targeting DbGate's internal 3000 |
| Resources | One replica, requests 250m/250Mi, limits 500m/500Mi |
| Storage and login | Non-root UID 1000, ephemeral workspace, anonymous app protected by Keycloak/Authservice on every path |
| Test entry points | `test:all`, `test:health-check`, `test:trust-bundle`, `test:ingress`, `test:ui` |

The artifact name changes to `dbgate`. Change the bundle package source/name accordingly; existing
Helm chart/component names and values remain `dbeaver` and `uds-dbeaver-config`. The current Next HCL
bundle is preserved rather than migrating back to legacy YAML. Reuse the six legacy variable values
as top-level scalar variables in its consumer config. The checked-in HCL demonstrates this, including
multiline YAML strings. The `deploy-dbeaver-config` task accepts the existing YAML `variables.dbeaver` block unchanged,
performs this format translation in a temporary mode-0600 file, calls `deploy:test-bundle`, and removes
the temporary file. It forwards the six package string variables and ignores the five older
external-secrets provisioning variables, which belong to the separate secrets adapter. It never
prints their values. For PostgreSQL connections without an explicit SSL mode, an exact host/port
match to a `remoteProtocol: TLS` egress rule adds `sslmode: verify-full` and defaults an omitted
`USE_UDS_TRUST_BUNDLE` to `"true"`. Explicit SSL modes and trust choices remain unchanged.
Direct HCL/Zarf/Helm inputs still require explicit TLS settings. Run adapter regression checks with
`node --test tasks/deploy-dbeaver-config.test.mjs`.
Node is required for this adapter. Package/bundle source selection still changes to the DbGate artifact;
CloudBeaver APIs and state are not interchangeable.

Both public `values/common-*.yaml` files and the UDS chart defaults are copied verbatim from the
baseline. `zarf-values.yaml` additionally accepts the two existing chart-name maps for Next package
values. `chart` is a symlink to `charts/uds-dbeaver-config` so the MCP validator can inspect the same
chart while existing chart paths remain intact.

The baseline test bundle uses the exact published database dependencies and original unseeded
database state. See [database and test parity](database-parity.md). There are no additional database
fixtures or security test profiles. The original Oracle inline credential is replaced by a Secret reference.

## Connections

```yaml
example-database-connection:
  provider: postgresql
  driver: postgres-jdbc
  name: Example DB
  savePassword: true
  showSystemObjects: false
  readOnly: false
  configuration:
    host: pg-cluster.postgres.svc.cluster.local
    port: "5432"
    database: postgres
    properties:
      sslmode: verify-full
  credentials:
    secretName: dbeaver-dev-appteam1.user.pg-cluster.credentials.postgresql.acid.zalan.do
    usernameKey: username
    passwordKey: password
```

The Secret must exist in the application's namespace. Arbitrary Secret key names are supported as
in DBeaver; values never enter committed files or rendered Helm configuration. Custom CAs use the
existing `USE_UDS_TRUST_BUNDLE` interface. IDs may contain
letters, digits, hyphens and underscores, starting with a letter, up to 51 characters.

PostgreSQL supports `postgresql/postgres-jdbc`. TCP is preserved when TLS is not configured;
`configuration.properties.sslmode: verify-full` enables certificate and hostname verification.
Weaker TLS modes and unverified JDBC properties fail rendering instead of being silently ignored.

Oracle supports `oracle/oracle_thin`. `configuration.database` remains the service name, such as
`FREEPDB1`. Set `configuration.protocol: tcps` and
`configuration.properties.oracle.net.ssl_server_dn_match: "true"`. The chart generates a Node Oracle
descriptor with `SSL_SERVER_DN_MATCH=YES`; no descriptor Secret is required. Optional
`configuration.schema` selects a starting schema in DbGate.
Without it, browse available schemas. No credentials are included in the descriptor.

Omitted `readOnly` defaults to `true`, matching CloudBeaver. Explicit `readOnly: true` enables DbGate's
UI flag; explicit `false` leaves it unset. SQL authorization must still come
from database grants. The tests preserve DBeaver's original permissions and SQL scenarios; they do not add a write-denial scenario.

## Explicit compatibility limits

- This is deployment/configuration compatibility for the PostgreSQL/Oracle Dev/Test model, not
  CloudBeaver UI/API, JDBC-driver, workspace/session, saved-script, or preference compatibility.
- Inline `configuration.user/password` is rejected. Convert the baseline's illustrative inline Oracle
  credentials to Secret references. Never use real application credentials or data for this test.
- Explicit JDBC URLs, other drivers, arbitrary JDBC properties and weaker TLS modes are rejected.
  Use the supported host/port/database/protocol fields. No general JDBC compatibility is claimed.
- `savePassword` and `showSystemObjects` retain accepted map fields, but DbGate manages its own UI
  presentation. Credentials remain server-side. Nonempty CloudBeaver folder configuration is unsupported.
- DBeaver's hostname algorithm is retained, including its namespace alias behavior: do not combine
  names such as `team-a` and `dbeaver-team-a` which generate the same host. Use distinct canonical
  `dbeaver-<group>` namespaces. Multiple namespaces are render-tested, not concurrently runtime-tested.
- Only the upstream CE flavor is available. IronBank/registry1 and FIPS remain outside this prototype.
  The upstream package includes the same scan-only SBOM shim and metadata check, identifying DbGate.

## Authentication, trust and restart

Authservice protects web, API and SSE with the existing SSO identity and admin route. No WebSocket or
API bypass policies are added. DbGate's internal auth is skipped behind that protection. Shell
connection/scripting flags are empty because the upstream treats any nonempty string, including
`false`, as enabled. Explicit connection permissions prevent users adding/editing targets.

The original local chart starts the unchanged Node bundle directly because the upstream wrapper
modifies `/etc/hosts` and cannot run with the selected non-root/read-only settings.

When `USE_UDS_TRUST_BUNDLE=true`, Node uses `--use-openssl-ca`; both OpenSSL CA paths and
`NODE_EXTRA_CA_CERTS` select the mounted Core bundle. The CA directory contains only Core's PEM,
not the image's hashed system CA directory. This replaces default trust with the Core CA set,
matching DBeaver's replacement Java truststore. PostgreSQL TLS also receives that bundle explicitly.
The trust test checks exact certificate-set equality, the reference RDS roots, and the running
process's trust configuration. Node's supported CA selection is described in its
[command-line documentation](https://nodejs.org/download/release/latest-v22.x/docs/api/cli.html#ssl_cert_filefile).

With the flag disabled, Node uses its upstream default trust. Core bundle reload labels target only
`app=dbeaver`; the optional mount permits Core to distribute the bundle after the Package CR exists.
Missing enabled trust provides no fallback to image CAs. CA rotation and late arrival are not tested
by the DBeaver suite. Workspace data is `emptyDir`; declared targets are recreated from configuration.
