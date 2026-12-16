#!/usr/bin/env bash
set -euo pipefail

CONTAINER_ID="${PARAM_CONTAINER_ID:-}"

if [[ ! "$CONTAINER_ID" =~ ^[a-zA-Z0-9_.-]{1,64}$ ]]; then
  echo "ID de container inválido." >&2
  exit 1
fi

docker logs --tail 120 "$CONTAINER_ID" 2>&1
