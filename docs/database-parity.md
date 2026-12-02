# DBeaver Database And Test Parity

The baseline uses the actual dependency packages from `uds-packages/dbeaver` commit
`131c9035b1eccf4e36557c17c83584ae1d36aa02`, rather than substitute database containers.

| Setting | Both Packages |
| --- | --- |
| PostgreSQL package | `postgres-operator:2.0.3-uds.6-upstream` |
| PostgreSQL runtime image | `ghcr.io/zalando/spilo-18:4.1-p2`, configured for PostgreSQL 16 |
| PostgreSQL configuration | Team `dbeaver`, one instance, 100Mi volume, original users/databases/ingress |
| PostgreSQL target | `pg-cluster.postgres.svc.cluster.local:5432/postgres` |
| Oracle package | `oracle-db:23.26.3.0-uds.0-upstream` |
| Oracle ARM64 image | `container-registry.oracle.com/database/free:23.26.3.0-lite-arm64` |
| Oracle target | `oracle-db.oracle-db.svc.cluster.local:1521/FREEPDB1` |
| Connection IDs | `example-database-connection`, `oracle-db-connection` |
| Connection labels | `Example DB`, `Oracle DB Free` |
| Baseline seed data | None; the reference does not seed an application dataset |
| Baseline queries | PostgreSQL `SELECT 1`; Oracle `SELECT 1 FROM DUAL`, `CON_NAME`, `V$INSTANCE` |
| Browser projects | Chromium and Firefox; exact Playwright 1.65.1 dependencies |
| Core test roots | Same RDS GovCloud West PEM fixture, verified in the running process |

The suite preserves DBeaver's test scope. UI selectors and Node trust inspection are adapted to
DbGate; no extra security scenarios, synthetic tables, fixture databases, profiles or network probes
are included. Authentication checks the same Keycloak cookie and final redirect. It uses fresh
in-memory sessions and environment credentials to avoid writing reusable authentication or secrets.

| DBeaver check | DbGate equivalent |
| --- | --- |
| Packaged SBOM shim version, PURL and CPE match the app image | Same task and assertions, with DbGate product identity |
| Deployment Available | Same Deployment and namespace |
| Exact UDS CA set, RDS roots, running JVM trust settings | Exact UDS CA set, same RDS roots, running Node trust settings |
| Ingress returns HTTP 200 after redirects | Same URL and assertion |
| Keycloak cookie exists, is nonempty, has SSO domain; final redirect | Same assertions |
| Connection shows connected; SQL editor enabled; expected grid values | DbGate object list, connection session, enabled editor action, expected table values |

The reference's inline Oracle credential becomes a Secret reference. A small test-only Helm chart
copies the upstream package-owned Secret into the application namespace using server-side `lookup`.
It never places credential values in consumer values, command arguments, reports or source files.
Offline rendering intentionally has no Secret data; the bundle orders Oracle before this chart.
The PostgreSQL operator supplies its original cross-namespace credential Secret.

The scaffold-selected Next HCL bundle and its matching common tasks remain in use. The reference's
legacy Helm override is mapped to the exact PostgreSQL package's declared Zarf values interface.
Package signature policy preserves PostgreSQL's publisher keyless identity. The published Oracle
package is unsigned on both architectures, so its local experimental bundle explicitly records that.

The application remains DbGate CE. UI/API, native database drivers, workspace formats, release
flavors and FIPS behavior cannot be made identical to CloudBeaver by changing deployment values.

## Mission Inf deployment fit

Compared the confirmed non-CUI Mission Inf checkout at
[`d4f8eb89`](https://gitlab.sonic.mil/project-blue/defense-unicorns/shipmates/pbme/mission-inf/-/tree/d4f8eb89368cdc47a7f79cf615880dbdbe1dbaf1)
with this prototype and the DBeaver reference above. This was a source and synthetic render comparison;
no Terraform state, mission database, or deployment was accessed.

| Deployment requirement | Assessment |
| --- | --- |
| Per-application namespace, admin hostname, SSO client/groups, network rules and portal annotations | Synthetic renders match DBeaver's Package CR except the friendly login name. |
| Shared database credentials | Preserve the separate external-secrets adapter and its `db-credentials` Secret, with `username` and `password` keys, in the application namespace. The local Oracle Secret bridge is only a dev-bundle fixture. |
| Database writes | Both the shared PostgreSQL definition and the Oracle override set `readOnly: false`; the prototype preserves this setting. |
| External PostgreSQL RDS | `deploy-dbeaver-config` maps an exact host/port TLS egress rule to `sslmode: verify-full` and defaults an omitted trust flag to Core CA trust. Explicit SSL/trust choices remain unchanged. Direct chart/HCL inputs need explicit TLS settings. |
| Oracle RDS TCPS | The Oracle override's `oracle_thin`, `protocol: tcps`, port `2484`, service name and UDS trust flag render as a Thin-mode TCPS descriptor with hostname checking and the Core CA bundle. Connection success remains unverified. |
| Deployment artifact | Mission Inf selects `dbeaver:26.2.3-uds.1-registry1` through the legacy Terraform entry point. This prototype supplies a local `dbgate` upstream artifact and a Next test bundle; it cannot replace that source without deployment integration and inventory review. |

The YAML adapter now handles the shared definition's implicit PostgreSQL TLS requirement. With
direct HCL/Zarf/Helm inputs, set `USE_UDS_TRUST_BUNDLE: "true"` and
`configuration.properties.sslmode: verify-full` explicitly, with the endpoint's CA in the Core bundle.
[pgJDBC defaults to `sslmode=prefer`](https://jdbc.postgresql.org/documentation/use/); the DbGate chart
requires an explicit TLS setting, which the adapter now supplies from the matching egress rule.

The adapter ignores the shared definition's five older provisioning variables
(`EXTERNAL_SECRETS_IRSA_ARN`, `EXTERNAL_SECRETS_AWS_REGION`,
`EXTERNAL_SECRETS_SERVICE_ACCOUNT_NAME`, `RDS_SECRET_NAME`, `DB_SECRET`). Keep secret provisioning in
the separate external-secrets adapter. The converter handles package variables, not Terraform or
chart overrides; preserve portal annotations through the chart values interface during integration.

The existing dev bundle remains the DBeaver baseline: in-cluster PostgreSQL 16 and Oracle Free 23
on plain TCP port 1521. It does not establish Oracle RDS 19 / TCPS 2484 compatibility or PostgreSQL
RDS TLS connectivity. The next functional check is an approved non-CUI RDS-equivalent test using
these settings. The reviewed staging manifests disable DBeaver; this comparison changes no stage
eligibility or FIPS requirement.

Sources: [shared deployment and portal override](https://gitlab.sonic.mil/project-blue/defense-unicorns/shipmates/pbme/mission-inf/-/blob/d4f8eb89368cdc47a7f79cf615880dbdbe1dbaf1/stacks/defaults/pbme-uds-pkg/dbeaver.yaml),
[external-secrets adapter](https://gitlab.sonic.mil/project-blue/defense-unicorns/shipmates/pbme/mission-inf/-/blob/d4f8eb89368cdc47a7f79cf615880dbdbe1dbaf1/stacks/defaults/pbme-uds-pkg/dbeaver-external-secrets-adapter.yaml),
[Oracle override](https://gitlab.sonic.mil/project-blue/defense-unicorns/shipmates/pbme/mission-inf/-/blob/d4f8eb89368cdc47a7f79cf615880dbdbe1dbaf1/stacks/deploy/mission-apps/mswp/deployment/deployment_defaults.yaml),
[staging exclusion](https://gitlab.sonic.mil/project-blue/defense-unicorns/shipmates/pbme/mission-inf/-/blob/d4f8eb89368cdc47a7f79cf615880dbdbe1dbaf1/stacks/deploy/mission-apps/mswp/deployment/mswp-stg.yaml).
