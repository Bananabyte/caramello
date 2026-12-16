#!/usr/bin/env bash
set -euo pipefail

ROTINA_NOME="${PARAM_ROTINA_NOME:-}"
if [[ ! "$ROTINA_NOME" =~ ^[a-z0-9][a-z0-9-]{0,39}$ ]]; then
  echo "Nome inválido." >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

python3 - "$ROTINA_NOME" "$SCRIPT_DIR/executar.sh" << 'PY'
import json
import os
import subprocess
import sys

nome = sys.argv[1]
exec_script = sys.argv[2]
cfg_path = f"/etc/meu-painel/backups/{nome}.json"

if not os.path.isfile(cfg_path):
    sys.exit(1)

with open(cfg_path, "r", encoding="utf-8") as f:
    data = json.load(f)

data["ativo"] = not bool(data.get("ativo", True))
with open(cfg_path, "w", encoding="utf-8") as f:
    json.dump(data, f, indent=2)

tag = f"# MEU-PAINEL-BKP:{nome}"
res = subprocess.run(["crontab", "-l"], capture_output=True, text=True)
linhas = res.stdout.splitlines() if res.returncode == 0 else []
novas_linhas = [l for l in linhas if tag not in l]

cron = data.get("cron", "manual")
if cron and cron != "manual":
    prefixo = "" if data["ativo"] else "# "
    novas_linhas.append(f"{prefixo}{cron} PARAM_ROTINA_NOME={nome} /bin/bash {exec_script} >/var/log/meu-painel-bkp-{nome}.log 2>&1 {tag}")

subprocess.run(["crontab", "-"], input="\n".join(novas_linhas).strip() + "\n", text=True, check=True)
PY
