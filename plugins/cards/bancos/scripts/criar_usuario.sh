#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import os
import re
import subprocess

motor = os.environ.get("PARAM_MOTOR", "").strip().lower()
usuario = os.environ.get("PARAM_USUARIO", "").strip()
host = os.environ.get("PARAM_HOST", "localhost").strip() or "localhost"
senha = os.environ.get("PARAM_SENHA", "")
banco = os.environ.get("PARAM_BANCO", "").strip()
priv = os.environ.get("PARAM_PRIVILEGIO", "ALL").strip().upper()

if motor not in ("mariadb", "postgres"):
    raise SystemExit("Motor SQL inválido.")

if not re.match(r"^[a-zA-Z0-9_]{1,32}$", usuario):
    raise SystemExit("Nome de usuário inválido.")

if usuario.lower() in ("root", "postgres", "mysql", "mariadb", "mariadb.sys"):
    raise SystemExit("Usuário reservado do sistema não pode ser alterado por aqui.")

if senha:
    if len(senha) < 4:
        raise SystemExit("Se informar uma senha, ela deve ter pelo menos 4 caracteres.")
    if any(c in senha for c in ("'", '"', "\\", "\n", "\r", "\0")):
        raise SystemExit("A senha contém aspas ou caracteres inválidos.")

if not re.match(r"^[a-zA-Z0-9_]{1,48}$", banco):
    raise SystemExit("Selecione um banco de dados válido.")

if priv not in ("ALL", "WRITE", "SELECT"):
    raise SystemExit("Nível de privilégio inválido.")

if motor == "mariadb":
    if not re.match(r"^[a-zA-Z0-9._%-]{1,60}$", host):
        raise SystemExit("Origem/Host inválido (use localhost, %, IP ou sub-rede como 192.168.1.%).")

    r_chk = subprocess.run(
        ["mysql", "-N", "-B", "-e", f"SELECT COUNT(*) FROM mysql.user WHERE User='{usuario}' AND Host='{host}';"],
        capture_output=True, text=True
    )
    existe = (r_chk.returncode == 0 and r_chk.stdout.strip() == "1")

    if not existe and not senha:
        raise SystemExit(f"Usuário '{usuario}'@'{host}' ainda não existe: informe uma senha.")

    if priv == "ALL":
        perm = "ALL PRIVILEGES"
    elif priv == "WRITE":
        perm = "SELECT, INSERT, UPDATE"
    else:
        perm = "SELECT"

    stmts = []
    if not existe:
        stmts.append(f"CREATE USER '{usuario}'@'{host}' IDENTIFIED BY '{senha}';")
    elif senha:
        stmts.append(f"ALTER USER '{usuario}'@'{host}' IDENTIFIED BY '{senha}';")

    stmts.append(f"REVOKE ALL PRIVILEGES ON `{banco}`.* FROM '{usuario}'@'{host}';")
    stmts.append(f"GRANT {perm} ON `{banco}`.* TO '{usuario}'@'{host}';")
    stmts.append("FLUSH PRIVILEGES;")

    for st in stmts:
        res = subprocess.run(["mysql", "-e", st], capture_output=True, text=True)
        if res.returncode != 0 and "REVOKE" not in st:
            raise SystemExit(res.stderr.strip() or "Erro ao configurar usuário/permissão no MariaDB.")

elif motor == "postgres":
    r_chk = subprocess.run(
        ["su", "-", "postgres", "-c", f"psql -t -A -c \"SELECT 1 FROM pg_roles WHERE rolname='{usuario}';\""],
        capture_output=True, text=True
    )
    existe = (r_chk.returncode == 0 and r_chk.stdout.strip() == "1")

    if not existe and not senha:
        raise SystemExit(f"Role '{usuario}' ainda não existe: informe uma senha.")

    if not existe:
        q_role = f"CREATE ROLE {usuario} LOGIN PASSWORD '{senha}';"
        r1 = subprocess.run(["su", "-", "postgres", "-c", f'psql -v ON_ERROR_STOP=1 -c "{q_role}"'], capture_output=True, text=True)
        if r1.returncode != 0:
            raise SystemExit(r1.stderr.strip() or "Erro ao criar role PostgreSQL.")
    elif senha:
        q_role = f"ALTER ROLE {usuario} WITH PASSWORD '{senha}';"
        r1 = subprocess.run(["su", "-", "postgres", "-c", f'psql -v ON_ERROR_STOP=1 -c "{q_role}"'], capture_output=True, text=True)
        if r1.returncode != 0:
            raise SystemExit(r1.stderr.strip() or "Erro ao atualizar senha no PostgreSQL.")

    subprocess.run(["su", "-", "postgres", "-c", f'psql -c "REVOKE ALL PRIVILEGES ON DATABASE {banco} FROM {usuario};"'], check=False)

    if priv == "ALL":
        q_grant = f"GRANT ALL PRIVILEGES ON DATABASE {banco} TO {usuario};"
        r2 = subprocess.run(["su", "-", "postgres", "-c", f'psql -v ON_ERROR_STOP=1 -c "{q_grant}"'], capture_output=True, text=True)
        if r2.returncode != 0:
            raise SystemExit(r2.stderr.strip() or "Erro ao conceder privilégios.")
        q_schema = (
            f"GRANT ALL ON SCHEMA public TO {usuario}; "
            f"GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO {usuario}; "
            f"GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO {usuario};"
        )
        subprocess.run(["su", "-", "postgres", "-c", f'psql -d {banco} -c "{q_schema}"'], check=False)
    elif priv == "WRITE":
        q_conn = f"GRANT CONNECT ON DATABASE {banco} TO {usuario};"
        subprocess.run(["su", "-", "postgres", "-c", f'psql -v ON_ERROR_STOP=1 -c "{q_conn}"'], check=False)
        q_wr = (
            f"REVOKE CREATE ON SCHEMA public FROM {usuario}; "
            f"REVOKE DELETE, TRUNCATE ON ALL TABLES IN SCHEMA public FROM {usuario}; "
            f"GRANT USAGE ON SCHEMA public TO {usuario}; "
            f"GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO {usuario}; "
            f"GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO {usuario}; "
            f"ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE ON TABLES TO {usuario}; "
            f"ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO {usuario};"
        )
        r2 = subprocess.run(["su", "-", "postgres", "-c", f'psql -d {banco} -v ON_ERROR_STOP=1 -c "{q_wr}"'], capture_output=True, text=True)
        if r2.returncode != 0:
            raise SystemExit(r2.stderr.strip() or "Erro ao conceder permissão de escrita sem delete.")
    else:
        q_conn = f"GRANT CONNECT ON DATABASE {banco} TO {usuario};"
        subprocess.run(["su", "-", "postgres", "-c", f'psql -v ON_ERROR_STOP=1 -c "{q_conn}"'], check=False)
        q_ro = (
            f"REVOKE CREATE ON SCHEMA public FROM {usuario}; "
            f"REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA public FROM {usuario}; "
            f"GRANT USAGE ON SCHEMA public TO {usuario}; "
            f"GRANT SELECT ON ALL TABLES IN SCHEMA public TO {usuario}; "
            f"ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO {usuario};"
        )
        r2 = subprocess.run(["su", "-", "postgres", "-c", f'psql -d {banco} -v ON_ERROR_STOP=1 -c "{q_ro}"'], capture_output=True, text=True)
        if r2.returncode != 0:
            raise SystemExit(r2.stderr.strip() or "Erro ao conceder permissão de leitura.")

print(f"Acesso ({priv}) aplicado para '{usuario}' ({host}) no banco '{banco}'.")
PY
