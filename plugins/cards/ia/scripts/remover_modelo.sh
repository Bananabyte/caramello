#!/usr/bin/env bash
set -euo pipefail

MODELO="${PARAM_MODELO:-}"
if [[ ! "$MODELO" =~ ^[a-zA-Z0-9._:/-]{2,80}$ ]]; then
  echo "Nome de modelo inválido." >&2
  exit 1
fi

ollama rm "$MODELO"
