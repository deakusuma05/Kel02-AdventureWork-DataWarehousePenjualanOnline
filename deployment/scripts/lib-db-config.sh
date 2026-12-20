#!/usr/bin/env bash
# Kelompok 02 - shared database target configuration (sourced, never executed).
#
# Two modes are supported and both are read from the rendered kel02.env:
#   local    - the isolated MySQL instance in /opt/kel02-dwo/runtime/mysql
#              (kel02-mysql.service, loopback 127.0.0.1:3306). Legacy mode.
#   existing - a MySQL server that already holds the data warehouse (for
#              example imported once through phpMyAdmin). The installer never
#              creates, drops or re-imports that database; it only adds the
#              analytical views and the closed read-only account.
#
# Exposed helpers (no secret is ever printed):
#   kel02_load_db_config      read kel02.env into KEL02_DB_* variables
#   kel02_db_is_local         true in the legacy local-instance mode
#   kel02_db_host/port/name   connection target
#   kel02_mysql_client        absolute mysql client path (empty if missing)
#   kel02_db_password         password of the read-only account (from file)
#   kel02_root_password       root/admin password for provisioning (from file)

KEL02_APP_ROOT="${KEL02_APP_ROOT:-/opt/kel02-dwo}"

kel02_env_file() {
  local f
  for f in "$KEL02_APP_ROOT/config/kel02.env" \
           "$KEL02_APP_ROOT/current/config/kel02.env" \
           "$KEL02_APP_ROOT/shared/kel02.env"; do
    if [ -f "$f" ]; then printf '%s\n' "$f"; return 0; fi
  done
  return 1
}

kel02_load_db_config() {
  local envf
  envf="$(kel02_env_file)" || return 1
  # shellcheck disable=SC1090
  set -a; . "$envf"; set +a
  KEL02_DB_MODE="${KEL02_DB_MODE:-local}"
  KEL02_DB_HOST="${DW_HOST:-127.0.0.1}"
  KEL02_DB_PORT="${DW_PORT:-3306}"
  KEL02_DB_DATABASE="${DW_DATABASE:-adventureworks_dw_haura_bersih}"
  KEL02_DB_USER="${DW_USER:-kel02_local_olap_ro}"
  KEL02_DB_PASSWORD_FILE="${DW_PASSWORD_FILE:-}"
}

# Old installations have no KEL02_DB_MODE line: they are local.
kel02_db_is_local() { [ "${KEL02_DB_MODE:-local}" = local ]; }

kel02_mysql_client() {
  local c
  if kel02_db_is_local; then
    c="$KEL02_APP_ROOT/runtime/mysql/bin/mysql"
    [ -x "$c" ] && { printf '%s\n' "$c"; return 0; }
  fi
  for c in mysql mariadb; do
    if command -v "$c" >/dev/null 2>&1; then command -v "$c"; return 0; fi
  done
  return 1
}

kel02_db_password() {
  [ -n "${KEL02_DB_PASSWORD_FILE:-}" ] && [ -f "$KEL02_DB_PASSWORD_FILE" ] \
    && tr -d '\r\n' < "$KEL02_DB_PASSWORD_FILE"
}

kel02_root_password() {
  local f="$KEL02_APP_ROOT/private/mysql-root.pw"
  [ -f "$f" ] && tr -d '\r\n' < "$f"
}
