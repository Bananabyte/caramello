#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import os
import re
import subprocess

motor = os.environ.get("PARAM_MOTOR", "").strip().lower()
banco = os.environ.get("PARAM_BANCO", "").strip()

if motor not in ("mariadb", "postgres"):
    raise SystemExit("Motor SQL inválido.")

if not re.match(r"^[a-zA-Z0-9_]{1,48}$", banco):
    raise SystemExit("Nome de banco inválido.")

proibidos = {"mysql", "information_schema", "performance_schema", "sys", "postgres", "template0", "template1"}
if banco.lower() in proibidos:
    raise SystemExit("Banco reservado do sistema não pode ser excluído.")

if motor == "mariadb":
    res = subprocess.run(["mysql", "-e", f"DROP DATABASE `{banco}`;"], capture_output=True, text=True)
    if res.returncode != 0:
        raise SystemExit(res.stderr.strip() or "Erro ao excluir banco no MariaDB.")

elif motor == "postgres":
    res = subprocess.run(["su", "-", "postgres", "-c", f'psql -v ON_ERROR_STOP=1 -c "DROP DATABASE {banco};"'], capture_output=True, text=True)
    if res.returncode != 0:
        raise SystemExit(res.stderr.strip() or "Erro ao excluir banco no PostgreSQL.")

print(f"Banco '{banco}' excluído permanentemente.")
PY
