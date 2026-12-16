#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import os
import pwd
import re
import subprocess

usuario = os.environ.get("PARAM_USUARIO", "").strip()
acao = os.environ.get("PARAM_ACAO", "").strip().lower()

if not re.match(r"^[a-z_][a-z0-9_-]{0,30}$", usuario):
    raise SystemExit("Nome de usuário inválido.")

if acao not in ("bloquear", "desbloquear"):
    raise SystemExit("Ação inválida (use bloquear ou desbloquear).")

try:
    info = pwd.getpwnam(usuario)
    if info.pw_uid < 1000:
        raise SystemExit("Contas de sistema (UID < 1000) não podem ser bloqueadas aqui.")
except KeyError:
    raise SystemExit(f"Usuário '{usuario}' não encontrado.")

flag = "-L" if acao == "bloquear" else "-U"
res = subprocess.run(["usermod", flag, usuario], capture_output=True, text=True)
if res.returncode != 0:
    raise SystemExit(res.stderr.strip() or f"Erro ao {acao} usuário.")

estado_txt = "bloqueado" if acao == "bloquear" else "desbloqueado"
print(f"Usuário '{usuario}' {estado_txt} com sucesso.")
PY
