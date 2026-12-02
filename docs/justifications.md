# Experimental package boundaries

This unpublished Dev/Test prototype evaluates only synthetic data. It is not a release or FIPS
acceptance artifact. The MCP validator's remaining findings have these explicit dispositions.

| Check | Disposition and evidence |
| --- | --- |
| `ci-files` | Not applicable to this local experiment: organizational issue forms and release/scan/update/commitlint/lint/test workflows require registry/maintainer/runner onboarding. The PR template and executable local tasks are present. These 10 files remain release prerequisites; no hosted CI result is claimed. |
| `license-docs` | Not applicable to this prototype: organization ownership, contribution/security policies, code of conduct, dual-license explanation and ADR framework are not established here. AGPL-3.0 license and README exist; inventing maintainers or commercial terms would be inappropriate. These eight governance files remain onboarding work. The approved external database-IDE ADR supplies the decision context. |
| `tool-configs` | Renovate automation is not applicable to an unpublished local experiment. Pinned release metadata, image and dependency lockfile exist; enable update automation during release onboarding. |
| `monitor-presence` | The CE image has no configured Prometheus endpoint. A ServiceMonitor without an application metrics endpoint would not work. Readiness and restart checks cover deployment health only. |

The `chart` symlink points at the actual DBeaver-compatible config chart, allowing the validator's
chart-based UDS checks to execute. There is no duplicate rendered config chart. Generated browser
reports are ignored local artifacts; they are removed from the source tree before final validation.

UDS Base and Identity/Authorization are required. Test PostgreSQL/Oracle databases are disposable
fixtures; DbGate needs no application metadata database or persistent storage. There is no released
DbGate baseline or tested CloudBeaver-to-DbGate state migration. Rendered configuration parity and
fresh runtime tests do not prove in-place Zarf inventory/Helm ownership migration safety.

Enabled trust selects exactly the mounted Core CA set using Node/OpenSSL configuration. The test
checks CA identity equality, the same RDS roots and running-process configuration as the equivalent
Java truststore check. No per-connection CA extension or separate TLS test fixtures are included.
The existing CA setup and synthetic-user setup are retained for disposable test clusters. `dev`
reuses an existing cluster.

Compatibility retains the existing IntraNamespace and administrator-supplied network rules. Normal
database egress remains scoped by the supplied map. Every exposed path uses Authservice; no route
exemptions are added. Unsupported JDBC URLs/properties, inline credentials, and CloudBeaver folders
fail rendering instead of being silently ignored. Configuration compatibility details are in
[configuration.md](configuration.md).
