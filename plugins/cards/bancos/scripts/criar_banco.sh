#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import os
import re
import subprocess

motor = os.environ.get("PARAM_MOTOR", "").strip().lower()
banco = os.environ.get("PARAM_BANCO", "").strip()
charset = os.environ.get("PARAM_CHARSET", "").strip()
collate = os.environ.get("PARAM_COLLATE", "").strip()
dono = os.environ.get("PARAM_DONO", "").strip()
senha = os.environ.get("PARAM_SENHA", "")

if motor not in ("mariadb", "postgres"):
    raise SystemExit("Motor SQL inválido.")

if not re.match(r"^[a-zA-Z0-9_]{1,48}$", banco):
    raise SystemExit("Nome de banco inválido (use apenas letras, números e underline).")

proibidos = {"mysql", "information_schema", "performance_schema", "sys", "postgres", "template0", "template1"}
if banco.lower() in proibidos:
    raise SystemExit("Nome de banco reservado do sistema não permitido.")

if dono:
    if not re.match(r"^[a-zA-Z0-9_]{1,32}$", dono):
        raise SystemExit("Nome de usuário inválido.")
    if not senha or len(senha) < 4:
        raise SystemExit("Informe uma senha com pelo menos 4 caracteres para o usuário dono.")
    if any(c in senha for c in ("'", '"', "\\", "\n", "\r", "\0")):
        raise SystemExit("A senha contém aspas ou caracteres inválidos.")

if motor == "mariadb":
    cs = charset if re.match(r"^[a-zA-Z0-9_]{1,24}$", charset) else "utf8mb4"
    cl = collate if re.match(r"^[a-zA-Z0-9_]{1,48}$", collate) else "utf8mb4_unicode_ci"

    stmts = [f"CREATE DATABASE `{banco}` CHARACTER SET {cs} COLLATE {cl};"]
    if dono:
        stmts.append(f"CREATE USER IF NOT EXISTS '{dono}'@'localhost' IDENTIFIED BY '{senha}';")
        stmts.append(f"GRANT ALL PRIVILEGES ON `{banco}`.* TO '{dono}'@'localhost';")
        stmts.append("FLUSH PRIVILEGES;")
    sql = " ".join(stmts)
    res = subprocess.run(["mysql", "-e", sql], capture_output=True, text=True)
    if res.returncode != 0:
        raise SystemExit(res.stderr.strip() or "Erro ao criar banco no MariaDB.")

elif motor == "postgres":
    enc = charset.upper() if charset.upper() in ("UTF8", "LATIN1", "SQL_ASCII") else "UTF8"
    col = collate if re.match(r"^[a-zA-Z0-9._-]{1,32}$", collate) else "C.UTF-8"

    if dono:
        q_user = f"DO $$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '{dono}') THEN CREATE ROLE {dono} LOGIN PASSWORD '{senha}'; ELSE ALTER ROLE {dono} WITH PASSWORD '{senha}'; END IF; END $$;"
        r1 = subprocess.run(["su", "-", "postgres", "-c", f'psql -v ON_ERROR_STOP=1 -c "{q_user}"'], capture_output=True, text=True)
        if r1.returncode != 0:
            raise SystemExit(r1.stderr.strip() or "Erro ao criar role no PostgreSQL.")
        q_db = f"CREATE DATABASE {banco} OWNER {dono} ENCODING '{enc}' LC_COLLATE '{col}' LC_CTYPE '{col}' TEMPLATE template0;"
    else:
        q_db = f"CREATE DATABASE {banco} ENCODING '{enc}' LC_COLLATE '{col}' LC_CTYPE '{col}' TEMPLATE template0;"

    r2 = subprocess.run(["su", "-", "postgres", "-c", f'psql -v ON_ERROR_STOP=1 -c "{q_db}"'], capture_output=True, text=True)
    if r2.returncode != 0:
        raise SystemExit(r2.stderr.strip() or "Erro ao criar banco no PostgreSQL.")

print(f"Banco '{banco}' ({charset or 'UTF-8'} / {collate or 'padrão'}) criado com sucesso ({motor}).")
PY
