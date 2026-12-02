# Experimental DbGate CE UDS package

DbGate Community Edition 7.3.7 using the existing DBeaver package's configuration and test contract.
This is an unpublished Dev/Test evaluation using synthetic data. FIPS validation is separate.

The artifact is named `dbgate`; the component, Helm releases, Service, Deployment, Package CR,
selectors and SSO client retain DBeaver's names so a replacement keeps the existing namespace URL.
The service remains port 8978 and forwards to DbGate's port 3000. Do not deploy both applications into
the same namespace. The reference DBeaver repository is never modified.

The six existing Zarf variables and connection/Secret/network map shapes are preserved. See
[configuration and compatibility boundaries](docs/configuration.md) before substituting an artifact.
See the [Mission Inf deployment comparison](docs/database-parity.md#mission-inf-deployment-fit)
for RDS TLS settings and integration gaps. The scaffold-selected Next bundle remains HCL.
To use the existing non-secret YAML
`variables.dbeaver` block without editing it (Node required):

```bash
uds run deploy-dbeaver-config --with config=/path/to/uds-config.yaml --no-progress
```

The adapter translates the package variables into a temporary Next config and invokes the canonical
deploy task. It maps matching PostgreSQL TLS egress rules to verified client TLS and defaults to
Core CA trust, while leaving explicit settings intact. Older external-secrets provisioning variables
are ignored; the separate secrets adapter still supplies the credentials. Direct HCL and Zarf
variable inputs remain available.

The baseline test bundle uses DBeaver's exact published PostgreSQL and Oracle dependencies, including
PostgreSQL 16 and Oracle 23.26.3.0, original targets and unseeded database state. See
[database and test parity](docs/database-parity.md). The suite contains only DBeaver-equivalent checks.

Build and deploy on a clean disposable UDS cluster:

```bash
uds run create-deploy-test-bundle --no-progress
```

Supply the synthetic UDS user's credentials securely through environment variables. The complete
`create-deploy-test-bundle` task also configures DBeaver's public RDS test roots and synthetic user.
The default task recreates the local `uds` cluster with Core 1.16.0 through the pinned common
workflow. Use `dev` for an already provisioned test cluster. No task publishes artifacts. See
[test and clean-cluster instructions](tests/README.md).

[Tests](tests/README.md) use DBeaver's exact Playwright 1.65.1 dependencies and Chromium/Firefox
projects. [Observed results](docs/results.md), [validator justifications](docs/justifications.md), and
a [local PR draft](docs/pr-draft.md) distinguish configuration parity from functional verification.
