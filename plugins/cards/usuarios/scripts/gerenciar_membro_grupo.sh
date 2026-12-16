#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import grp
import os
import pwd
import re
import subprocess

acao = os.environ.get("PARAM_ACAO", "").strip().lower()
usuario = os.environ.get("PARAM_USUARIO", "").strip()
grupo = os.environ.get("PARAM_GRUPO", "").strip()

if acao not in ("adicionar", "remover"):
    raise SystemExit("Ação inválida.")

if not re.match(r"^[a-z_][a-z0-9_-]{0,31}$", usuario):
    raise SystemExit("Usuário inválido.")

if not re.match(r"^[a-z_][a-z0-9_-]{0,31}$", grupo):
    raise SystemExit("Grupo inválido.")

try:
    info_u = pwd.getpwnam(usuario)
    if info_u.pw_uid < 1000:
        raise SystemExit("Contas de sistema não podem ser alteradas.")
except KeyError:
    raise SystemExit(f"Usuário '{usuario}' não encontrado.")

try:
    info_g = grp.getgrnam(grupo)
except KeyError:
    raise SystemExit(f"Grupo '{grupo}' não encontrado.")

if acao == "adicionar":
    res = subprocess.run(["usermod", "-aG", grupo, usuario], capture_output=True, text=True)
    if res.returncode != 0:
        raise SystemExit(res.stderr.strip() or f"Erro ao associar '{usuario}' ao grupo '{grupo}'.")
    print(f"Usuário '{usuario}' associado ao grupo '{grupo}'.")
else:
    if info_u.pw_gid == info_g.gr_gid:
        raise SystemExit(f"'{grupo}' é o grupo primário de '{usuario}' e não pode ser desassociado.")
    res = subprocess.run(["gpasswd", "-d", usuario, grupo], capture_output=True, text=True)
    if res.returncode != 0:
        raise SystemExit(res.stderr.strip() or f"Erro ao desassociar '{usuario}' do grupo '{grupo}'.")
    print(f"Usuário '{usuario}' desassociado do grupo '{grupo}'.")
PY
