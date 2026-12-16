#!/usr/bin/env bash
set -euo pipefail

SRV="${PARAM_SERVIDOR:-}"
case "$SRV" in
  nginx|apache2|openlitespeed|lighttpd)
    DEBIAN_FRONTEND=noninteractive apt-get remove --purge -y "${SRV}*"
    DEBIAN_FRONTEND=noninteractive apt-get autoremove -y
    ;;
  *)
    echo "Servidor inválido." >&2
    exit 1
    ;;
esac
