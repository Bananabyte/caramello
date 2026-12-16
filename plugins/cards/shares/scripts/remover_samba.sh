#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import os
import re
import subprocess

nome = os.environ.get("PARAM_NOME", "").strip()
if not re.match(r"^[a-zA-Z0-9._-]{1,32}$", nome) or nome.lower() in ("global", "homes", "printers", "print$"):
    raise SystemExit("Nome de compartilhamento Samba inválido.")

smb_conf = "/etc/samba/smb.conf"
if not os.path.isfile(smb_conf):
    raise SystemExit("Arquivo /etc/samba/smb.conf não encontrado.")

with open(smb_conf, "r", encoding="utf-8") as f:
    linhas = f.readlines()

novas_linhas = []
pular = False
encontrado = False
for linha in linhas:
    s = linha.strip()
    if s.startswith("[") and s.endswith("]"):
        sec_atual = s[1:-1].strip()
        if sec_atual.lower() == nome.lower():
            pular = True
            encontrado = True
        else:
            pular = False
    if not pular:
        novas_linhas.append(linha)

if not encontrado:
    raise SystemExit(f"Compartilhamento [{nome}] não encontrado no smb.conf.")

with open(smb_conf, "w", encoding="utf-8") as f:
    f.writelines(novas_linhas)

subprocess.run(["systemctl", "reload-or-restart", "smbd"], check=False)
print(f"Compartilhamento Samba [{nome}] removido com sucesso.")
PY
