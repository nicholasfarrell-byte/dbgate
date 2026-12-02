variables = {
  USE_UDS_TRUST_BUNDLE = "true"
  DB_NETWORK_POLICIES = <<-YAML
oracle:
  remoteNamespace: oracle-db
  remoteSelector:
    app.kubernetes.io/name: oracle-db
  port: 1521
  description: "Allow DBeaver to Oracle DB connection"
postgres:
  remoteNamespace: postgres
  remoteSelector:
    cluster-name: pg-cluster
  port: 5432
  description: "Allow DBeaver to PostgreSQL connection"
YAML
  DATASOURCE_CONNECTIONS = <<-YAML
example-database-connection:
  provider: postgresql
  driver: postgres-jdbc
  name: Example DB
  savePassword: true
  showSystemObjects: false
  readOnly: false
  configuration:
    host: pg-cluster.postgres.svc.cluster.local
    port: '5432'
    database: postgres
  credentials:
    secretName: dbeaver-dev-appteam1.user.pg-cluster.credentials.postgresql.acid.zalan.do
    usernameKey: username
    passwordKey: password
oracle-db-connection:
  provider: oracle
  driver: oracle_thin
  name: Oracle DB Free
  savePassword: true
  showSystemObjects: false
  readOnly: false
  configuration:
    host: oracle-db.oracle-db.svc.cluster.local
    port: '1521'
    database: FREEPDB1
  credentials:
    secretName: oracle-db
    usernameKey: username
    passwordKey: oracle-password
YAML
}
