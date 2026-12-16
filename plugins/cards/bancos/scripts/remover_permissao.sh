#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import os
import re
import subprocess

motor = os.environ.get("PARAM_MOTOR", "").strip().lower()
banco = os.environ.get("PARAM_BANCO", "").strip()
usuario = os.environ.get("PARAM_USUARIO", "").strip()
host = os.environ.get("PARAM_HOST", "localhost").strip() or "localhost"

if motor not in ("mariadb", "postgres"):
    raise SystemExit("Motor SQL inválido.")

if not re.match(r"^[a-zA-Z0-9_]{1,48}$", banco) or not re.match(r"^[a-zA-Z0-9_]{1,32}$", usuario):
    raise SystemExit("Parâmetros de banco ou usuário inválidos.")

if usuario.lower() in ("root", "postgres", "mysql", "mariadb", "mariadb.sys"):
    raise SystemExit("Não é permitido revogar acesso de usuário interno do sistema.")

if motor == "mariadb":
    if not re.match(r"^[a-zA-Z0-9._%-]{1,60}$", host):
        raise SystemExit("Origem/Host inválido.")
    sql = f"REVOKE ALL PRIVILEGES ON `{banco}`.* FROM '{usuario}'@'{host}'; FLUSH PRIVILEGES;"
    res = subprocess.run(["mysql", "-e", sql], capture_output=True, text=True)
    if res.returncode != 0:
        raise SystemExit(res.stderr.strip() or "Erro ao revogar permissão no MariaDB.")

elif motor == "postgres":
    q1 = f"REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM {usuario}; REVOKE USAGE, CREATE ON SCHEMA public FROM {usuario};"
    subprocess.run(["su", "-", "postgres", "-c", f'psql -d {banco} -c "{q1}"'], check=False)
    q2 = f"REVOKE ALL PRIVILEGES ON DATABASE {banco} FROM {usuario};"
    res = subprocess.run(["su", "-", "postgres", "-c", f'psql -v ON_ERROR_STOP=1 -c "{q2}"'], capture_output=True, text=True)
    if res.returncode != 0:
        raise SystemExit(res.stderr.strip() or "Erro ao revogar permissão no PostgreSQL.")

print(f"Acesso de '{usuario}' ({host}) revogado do banco '{banco}'.")
PY
