Title: fix: align DbGate package and tests with DBeaver

## Description

Limit the experimental DbGate CE package to the existing DBeaver package's deployment contract and
test scenarios. Remove additional security tests, fixture databases, profiles and per-target CA
configuration. Use the original dependency packages, database state, targets, SQL and browser runner.
Add the equivalent packaged SBOM metadata check and replace Node default roots with the Core CA set
when the existing trust-bundle flag is enabled.

## Validation

`uds run create-deploy-test-bundle --no-progress` passed on the existing ARM64 cluster, including
package/bundle build, packaged SBOM metadata, deployment, health, exact Core CA set, ingress and
**5 browser tests passed** using the reference Docker runner. Helm lint, Zarf lint, shell syntax,
TypeScript with explicit Node ambient types and `git diff --check` passed. Read-only comparisons
confirmed reference configuration, fixtures and SQL. MCP validation reports 0 errors/execution errors
with 20 pre-existing prototype warnings, documented in `docs/justifications.md`.

See `docs/results.md` for exact commands, artifact identities and the reference TypeScript ambient-type
limitation. No hosted CI result is claimed.

## Limitations And Follow-up

Only the upstream CE flavor is implemented. UI selectors and native Node trust checks differ from
CloudBeaver's Java implementation. Authentication stays in memory and uses environment credentials.
The artifact source changes; existing CloudBeaver workspace/API/state and Zarf inventory migration
are not interchangeable or tested. Oracle inline credentials require Secret references. AMD64 runtime
and FIPS validation remain unverified. Organizational release onboarding remains incomplete.
