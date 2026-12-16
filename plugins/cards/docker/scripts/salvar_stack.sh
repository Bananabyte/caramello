#!/usr/bin/env bash
set -euo pipefail

STACK_NOME="${PARAM_STACK_NOME:-}"
YAML_B64="${PARAM_YAML_B64:-}"

if [[ ! "$STACK_NOME" =~ ^[a-z0-9][a-z0-9-]{0,39}$ ]]; then
  echo "Nome de stack inválido." >&2
  exit 1
fi

if [[ -z "$YAML_B64" ]]; then
  echo "Conteúdo YAML ausente." >&2
  exit 1
fi

STACK_DIR="/opt/meu-painel-stacks/${STACK_NOME}"
mkdir -p "$STACK_DIR"

python3 - "$YAML_B64" "${STACK_DIR}/docker-compose.yml" << 'PY'
import base64
import sys

raw = base64.b64decode(sys.argv[1]).decode("utf-8")
with open(sys.argv[2], "w", encoding="utf-8") as f:
    f.write(raw.strip() + "\n")
PY

cd "$STACK_DIR"
if docker compose version >/dev/null 2>&1; then
  docker compose up -d
elif command -v docker-compose >/dev/null 2>&1; then
  docker-compose up -d
else
  echo "Nenhum comando docker compose encontrado. Instale docker-compose." >&2
  exit 1
fi
