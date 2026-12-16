#!/usr/bin/env bash
set -euo pipefail

ROTINA_NOME="${PARAM_ROTINA_NOME:-}"
if [[ ! "$ROTINA_NOME" =~ ^[a-z0-9][a-z0-9-]{0,39}$ ]]; then
  echo "Nome inválido." >&2
  exit 1
fi

python3 - "$ROTINA_NOME" << 'PY'
import os
import subprocess
import sys

nome = sys.argv[1]
cfg_path = f"/etc/meu-painel/backups/{nome}.json"
if os.path.isfile(cfg_path):
    os.remove(cfg_path)

tag = f"# MEU-PAINEL-BKP:{nome}"
res = subprocess.run(["crontab", "-l"], capture_output=True, text=True)
if res.returncode == 0:
    novas = [l for l in res.stdout.splitlines() if tag not in l]
    conteudo = ("\n".join(novas).strip() + "\n") if novas else ""
    subprocess.run(["crontab", "-"], input=conteudo, text=True)
PY
