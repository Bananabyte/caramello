#!/usr/bin/env bash
set -euo pipefail

ARQUIVO_B64="${PARAM_ARQUIVO_B64:-}"
if [[ -z "$ARQUIVO_B64" ]]; then
  echo "Caminho ausente." >&2
  exit 1
fi

python3 - "$ARQUIVO_B64" << 'PY'
import base64
import os
import sys

caminho = base64.b64decode(sys.argv[1]).decode("utf-8").strip()
if not caminho.startswith("/") or ".." in caminho or not caminho.endswith(".tar.gz"):
    sys.stderr.write("Arquivo inválido.\n")
    sys.exit(1)

if os.path.isfile(caminho):
    os.remove(caminho)
PY
