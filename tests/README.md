# DBeaver-equivalent tests

The suite has the same scope as `uds-packages/dbeaver` commit
`131c9035b1eccf4e36557c17c83584ae1d36aa02`: SBOM metadata, health, Core trust, ingress,
Keycloak authentication, and the two PostgreSQL/Oracle SQL journeys in Chromium and Firefox.
See [the check mapping](../docs/database-parity.md). It uses the same dependency versions,
configuration, vendor-default database state, public CA fixture and Playwright 1.65.1 lockfile.
There are no added datasets, security profiles or additional test scenarios.

Reuse an existing healthy disposable UDS cluster. Supply the synthetic user's credentials through
`DBGATE_TEST_USER` and `DBGATE_TEST_PASSWORD` without writing them to files or terminal history.
The full workflow builds the Secret bridge and application with its SBOM shim, verifies the packaged
SBOM, builds/deploys the bundle, configures the reference CA roots and user, then runs the tests:

```bash
uds run create-deploy-test-bundle --no-progress
```

To rerun the runtime checks against the deployed package:

```bash
uds run test:all --no-progress
```

The default runner matches DBeaver's Docker Playwright 1.65.1 container. It receives test credentials
through environment variables. Passwords are excluded from step titles; cookies remain in memory;
traces and saved browser authentication are disabled. The suite contains five browser cases:
one authentication setup and two journeys in each browser.

The existing YAML configuration interface remains available:

```bash
uds run deploy-dbeaver-config --with config=tests/uds-config.yaml --no-progress
```

Open <https://dbeaver-dev-appteam1.admin.uds.dev> and sign in through Keycloak. Select **Example DB**
or **Oracle DB Free**; for Oracle select **SYSTEM** before **+ > Query**. Execute `SELECT 1;` or
`SELECT 1 FROM DUAL;`. Both databases contain their original system objects with no added tables.

For limited VM root disk, `UDS_UDS_CACHE` and `TMPDIR` can point to real directories on a larger
volume. Do not use a symlink as the Next cache root. The `default` task includes the common cluster
setup workflow; use the commands above to retain an existing cluster.
