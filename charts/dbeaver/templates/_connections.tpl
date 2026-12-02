{{/* Translate the existing CloudBeaver map without accepting inline credentials or silently ignoring JDBC settings. */}}
{{- define "dbgate.connections" -}}
{{- if .Values.config.dataSources.folders -}}{{- fail "CloudBeaver folders are unsupported by this DbGate adapter" -}}{{- end -}}
{{- $items := list -}}
{{- range $id, $c := .Values.config.dataSources.connections -}}
  {{- if not (regexMatch "^[A-Za-z][A-Za-z0-9_-]{0,50}$" $id) -}}{{- fail "Connection IDs must start with a letter and contain at most 51 letters, digits, hyphens or underscores" -}}{{- end -}}
  {{- $cfg := required "Connection configuration is required" $c.configuration -}}
  {{- if or (hasKey $cfg "user") (hasKey $cfg "password") -}}{{- fail "Inline credentials are unsupported: use credentials.secretName/usernameKey/passwordKey" -}}{{- end -}}
  {{- if $cfg.url -}}{{- fail "Explicit JDBC URLs are unsupported: use configuration.host/port/database/protocol" -}}{{- end -}}
  {{- $creds := required "Each connection requires Kubernetes Secret references" $c.credentials -}}
  {{- $engine := "" -}}
  {{- if and (eq $c.provider "postgresql") (eq $c.driver "postgres-jdbc") -}}{{- $engine = "postgres" -}}
  {{- else if and (eq $c.provider "oracle") (eq $c.driver "oracle_thin") -}}{{- $engine = "oracle" -}}
  {{- else -}}{{- fail "Only postgresql/postgres-jdbc and oracle/oracle_thin are supported" -}}{{- end -}}
  {{- $props := default dict $cfg.properties -}}
  {{- range $key, $value := $props -}}
    {{- if not (or (and (eq $engine "postgres") (eq $key "sslmode")) (and (eq $engine "oracle") (eq $key "oracle.net.ssl_server_dn_match"))) -}}
      {{- fail (printf "Unsupported JDBC property %s; it has no verified DbGate mapping" $key) -}}
    {{- end -}}
  {{- end -}}
  {{- $protocol := default "tcp" $cfg.protocol -}}
  {{- if not (has $protocol (list "tcp" "tcps")) -}}{{- fail "configuration.protocol must be tcp or tcps" -}}{{- end -}}
  {{- $tls := eq $protocol "tcps" -}}
  {{- if eq $engine "postgres" -}}
    {{- $mode := default "disable" $props.sslmode -}}
    {{- if not (has $mode (list "disable" "verify-full")) -}}{{- fail "PostgreSQL sslmode must be disable or verify-full; weaker TLS modes are unsupported" -}}{{- end -}}
    {{- $tls = or $tls (eq $mode "verify-full") -}}
  {{- else if and $tls (hasKey $props "oracle.net.ssl_server_dn_match") (ne (lower (toString (index $props "oracle.net.ssl_server_dn_match"))) "true") -}}
    {{- fail "Oracle TCPS requires oracle.net.ssl_server_dn_match=true" -}}
  {{- end -}}
  {{- $host := required "configuration.host is required" $cfg.host -}}
  {{- $port := required "configuration.port is required" $cfg.port -}}
  {{- $database := required "configuration.database is required" $cfg.database -}}
  {{- if and (eq $engine "oracle") (or (not (regexMatch "^[A-Za-z0-9_.:-]+$" $host)) (not (regexMatch "^[A-Za-z0-9_.-]+$" $database))) -}}{{- fail "Oracle host/service contains unsupported descriptor characters" -}}{{- end -}}
  {{- $items = append $items (dict "id" $id "label" (required "Connection name is required" $c.name) "engine" $engine "server" $host "port" $port "database" $database "schema" (default "" $cfg.schema) "credentials" $creds "tls" $tls "readOnly" (ternary $c.readOnly true (hasKey $c "readOnly"))) -}}
{{- end -}}
{{- dict "items" $items | toJson -}}
{{- end -}}
