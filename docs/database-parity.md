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
