#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import os
import re
import subprocess

nome = os.environ.get("PARAM_NOME", "").strip()
caminho = os.environ.get("PARAM_CAMINHO", "").strip()
acesso = os.environ.get("PARAM_ACESSO", "usuario_rw").strip()
usuarios = os.environ.get("PARAM_USUARIOS", "").strip()

if not re.match(r"^[a-zA-Z0-9._-]{1,32}$", nome) or nome.lower() in ("global", "homes", "printers", "print$"):
    raise SystemExit("Nome de compartilhamento Samba inválido.")

proibidos = {"/", "/boot", "/etc", "/var", "/usr", "/bin", "/sbin", "/lib", "/lib64", "/root"}
norm = os.path.normpath(caminho)
if not norm.startswith("/") or norm in proibidos:
    raise SystemExit("Diretório inválido ou protegido pelo sistema.")

if acesso not in ("usuario_rw", "usuario_ro", "guest_rw", "guest_ro"):
    raise SystemExit("Modo de acesso Samba inválido.")

if usuarios and not re.match(r"^[a-zA-Z0-9._,-]{1,128}$", usuarios):
    raise SystemExit("Lista de usuários contém caracteres inválidos.")

os.makedirs(norm, exist_ok=True)
if acesso.startswith("guest_"):
    os.chmod(norm, 0o777)

smb_conf = "/etc/samba/smb.conf"
if not os.path.isfile(smb_conf):
    raise SystemExit("Arquivo /etc/samba/smb.conf não encontrado. Verifique se o Samba está instalado.")

with open(smb_conf, "r", encoding="utf-8") as f:
    linhas = f.readlines()

# Remover seção existente com mesmo nome se houver
novas_linhas = []
pular = False
for linha in linhas:
    s = linha.strip()
    if s.startswith("[") and s.endswith("]"):
        sec_atual = s[1:-1].strip()
        pular = (sec_atual.lower() == nome.lower())
    if not pular:
        novas_linhas.append(linha)

writable = "yes" if acesso.endswith("_rw") else "no"
guest_ok = "yes" if acesso.startswith("guest_") else "no"

bloco = [
    f"\n[{nome}]\n",
    f"   path = {norm}\n",
    "   browseable = yes\n",
    f"   writable = {writable}\n",
    f"   guest ok = {guest_ok}\n",
    "   create mask = 0664\n",
    "   directory mask = 0775\n"
]

if not acesso.startswith("guest_") and usuarios:
    lista_users = " ".join([u.strip() for u in usuarios.split(",") if u.strip()])
    if lista_users:
        bloco.append(f"   valid users = {lista_users}\n")

novas_linhas.extend(bloco)

with open(smb_conf, "w", encoding="utf-8") as f:
    f.writelines(novas_linhas)

res_reload = subprocess.run(["systemctl", "reload-or-restart", "smbd"], capture_output=True, text=True)
if res_reload.returncode != 0:
    raise SystemExit(res_reload.stderr.strip() or "Erro ao reiniciar o serviço smbd.")

print(f"Compartilhamento Samba [{nome}] salvo em {norm}.")
PY
