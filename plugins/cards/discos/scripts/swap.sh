#!/usr/bin/env bash
set -euo pipefail
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

PART="${PARAM_PARTICAO:-}"
ACAO="${PARAM_ACAO:-}"

if [[ ! "$PART" =~ ^[a-zA-Z0-9_-]{1,32}$ ]]; then
  echo "Partição SWAP inválida." >&2
  exit 1
fi

DEV="/dev/${PART}"
if [[ ! -b "$DEV" ]]; then
  echo "Dispositivo $DEV não encontrado." >&2
  exit 1
fi

if [[ "$ACAO" == "on" ]]; then
  swapon "$DEV"
  echo "SWAP ativado em $DEV."
elif [[ "$ACAO" == "off" ]]; then
  swapoff "$DEV"
  echo "SWAP desativado em $DEV."
else
  echo "Ação SWAP inválida." >&2
  exit 1
fi
