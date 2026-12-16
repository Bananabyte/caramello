#!/usr/bin/env bash
set -euo pipefail

SRV="${PARAM_SERVIDOR:-}"

case "$SRV" in
  nginx)
    tail -n 80 /var/log/nginx/error.log /var/log/nginx/access.log 2>/dev/null || journalctl -u nginx -n 80 --no-pager
    ;;
  apache2)
    tail -n 80 /var/log/apache2/error.log /var/log/apache2/access.log 2>/dev/null || journalctl -u apache2 -n 80 --no-pager
    ;;
  openlitespeed)
    tail -n 80 /usr/local/lsws/logs/error.log 2>/dev/null || journalctl -u lsws -n 80 --no-pager
    ;;
  lighttpd)
    tail -n 80 /var/log/lighttpd/error.log 2>/dev/null || journalctl -u lighttpd -n 80 --no-pager
    ;;
  *)
    echo "Servidor inválido." >&2
    exit 1
    ;;
esac
