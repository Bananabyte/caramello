#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import grp
import os
import pwd
import re
import subprocess

nome = os.environ.get("PARAM_NOME", "").strip()
caminho = os.environ.get("PARAM_CAMINHO", "").strip()
acesso = os.environ.get("PARAM_ACESSO", "usuario_rw").strip()
usuarios = os.environ.get("PARAM_USUARIOS", "").strip()
grupos = os.environ.get("PARAM_GRUPOS", "").strip()
dono = os.environ.get("PARAM_DONO", "").strip()

if not re.match(r"^[a-zA-Z0-9._-]{1,32}$", nome) or nome.lower() in ("global", "homes", "printers", "print$"):
    raise SystemExit("Nome de compartilhamento Samba inválido.")

proibidos = {"/", "/boot", "/etc", "/var", "/usr", "/bin", "/sbin", "/lib", "/lib64", "/root"}
norm = os.path.normpath(caminho)
if not norm.startswith("/") or norm in proibidos:
    raise SystemExit("Diretório inválido ou protegido pelo sistema.")

if acesso not in ("usuario_rw", "usuario_ro", "guest_rw", "guest_ro"):
    raise SystemExit("Modo de acesso Samba inválido.")

if usuarios and not re.match(r"^[a-zA-Z0-9._,\s-]{1,128}$", usuarios):
    raise SystemExit("Lista de usuários contém caracteres inválidos.")

if grupos and not re.match(r"^[a-zA-Z0-9._,\s-]{1,128}$", grupos):
    raise SystemExit("Lista de grupos contém caracteres inválidos.")

os.makedirs(norm, exist_ok=True)
if acesso.startswith("guest_"):
    os.chmod(norm, 0o777)
else:
    os.chmod(norm, 0o775)

if dono:
    if not re.match(r"^[a-zA-Z0-9._-]+(:[a-zA-Z0-9._-]+)?$", dono):
        raise SystemExit("Formato de dono/grupo inválido (use usuario ou usuario:grupo).")
    partes_dono = dono.split(":", 1)
    try:
        uid = pwd.getpwnam(partes_dono[0]).pw_uid
        gid = grp.getgrnam(partes_dono[1]).gr_gid if len(partes_dono) == 2 else -1
        os.chown(norm, uid, gid)
    except KeyError as e:
        raise SystemExit(f"Usuário ou grupo Linux não encontrado: {e}")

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

if not acesso.startswith("guest_"):
    tokens_validos = []
    if usuarios:
        for u in re.split(r"[\s,]+", usuarios):
            u = u.strip()
            if u:
                tokens_validos.append(u)
    if grupos:
        for g in re.split(r"[\s,]+", grupos):
            g = g.strip().lstrip("@")
            if g:
                tokens_validos.append(f"@{g}")
    if tokens_validos:
        bloco.append(f"   valid users = {' '.join(tokens_validos)}\n")
    if grupos and acesso.endswith("_rw"):
        lista_g = [g.strip().lstrip("@") for g in re.split(r"[\s,]+", grupos) if g.strip()]
        if lista_g:
            bloco.append(f"   force group = {lista_g[0]}\n")

novas_linhas.extend(bloco)

with open(smb_conf, "w", encoding="utf-8") as f:
    f.writelines(novas_linhas)

res_reload = subprocess.run(["systemctl", "reload-or-restart", "smbd"], capture_output=True, text=True)
if res_reload.returncode != 0:
    raise SystemExit(res_reload.stderr.strip() or "Erro ao reiniciar o serviço smbd.")

print(f"Compartilhamento Samba [{nome}] salvo em {norm}.")
PY
