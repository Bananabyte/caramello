#!/usr/bin/env bash
set -euo pipefail

DADOS_B64="${PARAM_DADOS_B64:-}"
if [[ -z "$DADOS_B64" ]]; then
  echo "Dados ausentes." >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

python3 - "$DADOS_B64" "$SCRIPT_DIR/executar.sh" << 'PY'
import base64
import json
import os
import re
import subprocess
import sys

raw = base64.b64decode(sys.argv[1]).decode("utf-8")
exec_script = sys.argv[2]
data = json.loads(raw)

nome = str(data.get("nome", "")).strip().lower()
if not re.match(r"^[a-z0-9][a-z0-9-]{0,39}$", nome):
    sys.stderr.write("Nome de rotina inválido.\n")
    sys.exit(1)

destino = str(data.get("destino", "/var/backups/meu-painel")).strip()
if not destino.startswith("/") or ".." in destino:
    sys.stderr.write("Caminho de destino inválido.\n")
    sys.exit(1)

caminhos = [str(c).strip() for c in data.get("caminhos", []) if str(c).strip()]
for c in caminhos:
    if not c.startswith("/") or ".." in c:
        sys.stderr.write(f"Caminho inválido: {c}\n")
        sys.exit(1)

mysql = bool(data.get("mysql", False))
postgresql = bool(data.get("postgresql", False))
rclone_remote = str(data.get("rclone_remote", "")).strip().rstrip(":")
rclone_pasta = str(data.get("rclone_pasta", "Backup_Servidor")).strip().strip("/")
if rclone_remote and not re.match(r"^[a-zA-Z0-9_.-]{1,40}$", rclone_remote):
    sys.stderr.write("Nome do remoto rclone inválido.\n")
    sys.exit(1)

cron = str(data.get("cron", "manual")).strip()
retencao = max(1, min(100, int(data.get("retencao", 7))))
ativo = bool(data.get("ativo", True))

base_dir = "/etc/meu-painel/backups"
os.makedirs(base_dir, exist_ok=True)
os.makedirs(destino, exist_ok=True)

cfg_path = os.path.join(base_dir, f"{nome}.json")
with open(cfg_path, "w", encoding="utf-8") as f:
    json.dump({
        "nome": nome,
        "destino": destino,
        "caminhos": caminhos,
        "mysql": mysql,
        "postgresql": postgresql,
        "rclone_remote": rclone_remote,
        "rclone_pasta": rclone_pasta,
        "cron": cron,
        "retencao": retencao,
        "ativo": ativo
    }, f, indent=2)

tag = f"# MEU-PAINEL-BKP:{nome}"
res = subprocess.run(["crontab", "-l"], capture_output=True, text=True)
linhas = res.stdout.splitlines() if res.returncode == 0 else []
novas_linhas = [l for l in linhas if tag not in l]

if cron and cron != "manual":
    prefixo = "" if ativo else "# "
    cmd = f"{prefixo}{cron} PARAM_ROTINA_NOME={nome} /bin/bash {exec_script} >/var/log/meu-painel-bkp-{nome}.log 2>&1 {tag}"
    novas_linhas.append(cmd)

conteudo_cron = "\n".join(novas_linhas).strip() + "\n"
subprocess.run(["crontab", "-"], input=conteudo_cron, text=True, check=True)
print(f"Rotina '{nome}' salva com sucesso.")
PY
