#!/usr/bin/env bash
set -euo pipefail

STACK_NOME="${PARAM_STACK_NOME:-}"
OPERACAO="${PARAM_OPERACAO:-}"

if [[ ! "$STACK_NOME" =~ ^[a-z0-9][a-z0-9-]{0,39}$ ]]; then
  echo "Nome de stack inválido." >&2
  exit 1
fi

STACK_DIR="/opt/meu-painel-stacks/${STACK_NOME}"
if [[ ! -d "$STACK_DIR" ]]; then
  echo "Stack não encontrada." >&2
  exit 1
fi

COMPOSE_CMD="docker compose"
if ! docker compose version >/dev/null 2>&1; then
  if command -v docker-compose >/dev/null 2>&1; then
    COMPOSE_CMD="docker-compose"
  else
    echo "docker-compose não encontrado." >&2
    exit 1
  fi
fi

cd "$STACK_DIR"
case "$OPERACAO" in
  up)
    $COMPOSE_CMD up -d
    ;;
  down)
    $COMPOSE_CMD down
    ;;
  rm)
    $COMPOSE_CMD down --remove-orphans || true
    cd /
    rm -rf "$STACK_DIR"
    ;;
  *)
    echo "Operação inválida." >&2
    exit 1
    ;;
esac
