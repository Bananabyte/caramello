#!/usr/bin/env bash
set -euo pipefail

ACAO="${PARAM_ACAO:-}"
case "$ACAO" in
  start|stop|restart)
    systemctl "$ACAO" ollama
    ;;
  *)
    echo "Ação inválida." >&2
    exit 1
    ;;
esac
