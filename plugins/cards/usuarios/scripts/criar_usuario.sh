#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import os
import pwd
import re
import subprocess

usuario = os.environ.get("PARAM_USUARIO", "").strip()
senha = os.environ.get("PARAM_SENHA", "")
shell = os.environ.get("PARAM_SHELL", "/bin/bash").strip()
grupos_raw = os.environ.get("PARAM_GRUPOS", "").strip()
is_sudo = os.environ.get("PARAM_SUDO", "0").strip() == "1"

if not re.match(r"^[a-z_][a-z0-9_-]{0,30}$", usuario):
    raise SystemExit("Nome de usuário inválido (use apenas letras minúsculas, números, _ ou -).")

if usuario in ("root", "daemon", "bin", "sys", "nobody"):
    raise SystemExit("Conta reservada do sistema não permitida.")

if len(senha) < 6:
    raise SystemExit("A senha deve ter pelo menos 6 caracteres.")

shells_permitidos = ("/bin/bash", "/bin/sh", "/usr/sbin/nologin", "/bin/false")
if shell not in shells_permitidos:
    raise SystemExit("Shell selecionado não permitido.")

try:
    pwd.getpwnam(usuario)
    raise SystemExit(f"O usuário '{usuario}' já existe.")
except KeyError:
    pass

grupos = []
if grupos_raw:
    for g in grupos_raw.split(","):
        g_clean = g.strip()
        if not g_clean:
            continue
        if not re.match(r"^[a-z_][a-z0-9_-]{0,30}$", g_clean):
            raise SystemExit(f"Nome de grupo inválido: {g_clean}")
        grupos.append(g_clean)

if is_sudo and "sudo" not in grupos:
    grupos.append("sudo")

cmd = ["useradd", "-m", "-s", shell]
if grupos:
    cmd.extend(["-G", ",".join(grupos)])
cmd.append(usuario)

res = subprocess.run(cmd, capture_output=True, text=True)
if res.returncode != 0:
    raise SystemExit(res.stderr.strip() or "Erro ao executar useradd.")

res_pass = subprocess.run(["chpasswd"], input=f"{usuario}:{senha}\n", capture_output=True, text=True)
if res_pass.returncode != 0:
    raise SystemExit(res_pass.stderr.strip() or "Usuário criado, mas falhou ao definir senha.")

print(f"Usuário '{usuario}' criado com sucesso.")
PY
