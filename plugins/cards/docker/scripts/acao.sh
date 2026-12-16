#!/usr/bin/env bash
set -euo pipefail

CONTAINER_ID="${PARAM_CONTAINER_ID:-}"
OPERACAO="${PARAM_OPERACAO:-}"

if [[ ! "$CONTAINER_ID" =~ ^[a-zA-Z0-9_.-]{1,64}$ ]]; then
  echo "ID de container inválido." >&2
  exit 1
fi

case "$OPERACAO" in
  start)
    docker start "$CONTAINER_ID" >/dev/null
    ;;
  stop)
    docker stop "$CONTAINER_ID" >/dev/null
    ;;
  restart)
    docker restart "$CONTAINER_ID" >/dev/null
    ;;
  rm)
    docker rm -f "$CONTAINER_ID" >/dev/null
    ;;
  *)
    echo "Operação não permitida: $OPERACAO" >&2
    exit 1
    ;;
esac

echo "Operação '$OPERACAO' concluída para $CONTAINER_ID."
