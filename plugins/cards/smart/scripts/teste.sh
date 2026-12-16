#!/usr/bin/env bash
set -euo pipefail

DISPOSITIVO="${PARAM_DISPOSITIVO:-}"
MODO="${PARAM_MODO:-short}"

if [[ ! "$DISPOSITIVO" =~ ^/dev/(sd[a-z]+|nvme[0-9]+n[0-9]+|vd[a-z]+|hd[a-z]+)$ ]]; then
  echo "Dispositivo inválido." >&2
  exit 1
fi

case "$MODO" in
  short|long)
    ;;
  *)
    echo "Modo de autoteste inválido." >&2
    exit 1
    ;;
esac

smartctl -t "$MODO" "$DISPOSITIVO" 2>&1
