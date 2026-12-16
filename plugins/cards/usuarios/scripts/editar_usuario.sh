#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import grp
import os
import pwd
import re
import subprocess

usuario = os.environ.get("PARAM_USUARIO", "").strip()
shell = os.environ.get("PARAM_SHELL", "/bin/bash").strip()
quer_sudo = os.environ.get("PARAM_SUDO", "0").strip() == "1"

if not re.match(r"^[a-z_][a-z0-9_-]{0,31}$", usuario):
    raise SystemExit("Nome de usuário inválido.")

try:
    info = pwd.getpwnam(usuario)
    if info.pw_uid < 1000:
        raise SystemExit("Contas de sistema (UID < 1000) não podem ser alteradas.")
except KeyError:
    raise SystemExit(f"Usuário '{usuario}' não encontrado.")

if shell not in ("/bin/bash", "/bin/sh", "/usr/sbin/nologin", "/sbin/nologin", "/bin/zsh"):
    raise SystemExit("Shell inválido.")

res_sh = subprocess.run(["usermod", "-s", shell, usuario], capture_output=True, text=True)
if res_sh.returncode != 0:
    raise SystemExit(res_sh.stderr.strip() or "Erro ao atualizar shell.")

grupo_admin = "sudo"
try:
    grp.getgrnam("sudo")
except KeyError:
    grupo_admin = "wheel"

if quer_sudo:
    res_add = subprocess.run(["usermod", "-aG", grupo_admin, usuario], capture_output=True, text=True)
    if res_add.returncode != 0:
        raise SystemExit(res_add.stderr.strip() or f"Erro ao adicionar ao grupo {grupo_admin}.")
else:
    subprocess.run(["gpasswd", "-d", usuario, grupo_admin], capture_output=True, text=True)

print(f"Shell e privilégios de '{usuario}' atualizados.")
PY
