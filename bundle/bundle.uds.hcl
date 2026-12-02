uds {
  bundle_api_version = "uds.dev/v1alpha1"
}
metadata {
  name = "dbgate-test"
  description = "DbGate using the DBeaver deployment interface on an existing UDS cluster"
  version = "dev"
}
package "postgres-operator" {
  source = "oci://ghcr.io/uds-packages/postgres-operator:2.0.3-uds.6-upstream"
  values_files = ["values/postgres-operator.yaml"]
  signature_verification {
    keyless {
      certificate_identity = "https://github.com/uds-packages/postgres-operator/.github/workflows/release.yaml@refs/heads/main"
      certificate_oidc_issuer = "https://token.actions.githubusercontent.com"
    }
  }
}
package "oracle-db" {
  source = "oci://ghcr.io/uds-packages/oracle-db:23.26.3.0-uds.0-upstream"
  signature_verification {
    verify = false
  }
}
package "test-support" {
  source = "../zarf-package-dbgate-test-support-${sys.arch}-dev.tar.zst"
  depends_on = [package.oracle-db]
  signature_verification {
    verify = false
  }
}
package "dbgate" {
  source = "../zarf-package-dbgate-${sys.arch}-dev.tar.zst"
  namespace = "dbeaver-dev-appteam1"
  depends_on = [package.postgres-operator, package.test-support]
  signature_verification {
    verify = false
  }
}
