#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import os
import pwd
import re
import subprocess

usuario = os.environ.get("PARAM_USUARIO", "").strip()
senha = os.environ.get("PARAM_SENHA", "")

if not re.match(r"^[a-z_][a-z0-9_-]{0,30}$", usuario):
    raise SystemExit("Nome de usuário inválido.")

try:
    info = pwd.getpwnam(usuario)
    if info.pw_uid < 1000:
        raise SystemExit("Contas de sistema (UID < 1000) não podem ter senha alterada aqui.")
except KeyError:
    raise SystemExit(f"Usuário '{usuario}' não encontrado.")

if len(senha) < 6:
    raise SystemExit("A nova senha deve ter pelo menos 6 caracteres.")

res = subprocess.run(["chpasswd"], input=f"{usuario}:{senha}\n", capture_output=True, text=True)
if res.returncode != 0:
    raise SystemExit(res.stderr.strip() or "Erro ao alterar senha via chpasswd.")

print(f"Senha do usuário '{usuario}' alterada com sucesso.")
PY
