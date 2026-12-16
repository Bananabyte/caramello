#!/usr/bin/env bash
set -euo pipefail

IFACE="${PARAM_INTERFACE:-}"
ACAO="${PARAM_ACAO:-}"

if [[ -z "$IFACE" || ! "$IFACE" =~ ^[a-zA-Z0-9._-]{1,32}$ ]]; then
  echo "Interface inválida." >&2
  exit 1
fi

if [[ "$ACAO" == "up" ]]; then
  nmcli device connect "$IFACE" >/dev/null
  echo "Interface $IFACE ativada."
elif [[ "$ACAO" == "down" ]]; then
  nmcli device disconnect "$IFACE" >/dev/null
  echo "Interface $IFACE desativada."
else
  echo "Ação inválida (use 'up' ou 'down')." >&2
  exit 1
fi
