#!/usr/bin/env bash
set -euo pipefail

DISPOSITIVO="${PARAM_DISPOSITIVO:-}"
if [[ ! "$DISPOSITIVO" =~ ^/dev/(sd[a-z]+|nvme[0-9]+n[0-9]+|vd[a-z]+|hd[a-z]+)$ ]]; then
  echo "Dispositivo inválido." >&2
  exit 1
fi

smartctl -a "$DISPOSITIVO" 2>&1 || true
