#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import json
import os
import re
import subprocess

motor = os.environ.get("PARAM_MOTOR", "").strip().lower()
banco = os.environ.get("PARAM_BANCO", "").strip()

if motor not in ("mariadb", "postgres"):
    raise SystemExit("Motor SQL inválido.")

if not re.match(r"^[a-zA-Z0-9_]{1,48}$", banco):
    raise SystemExit("Nome de banco inválido.")

charset = ""
collate = ""
usuarios = []

if motor == "mariadb":
    sql_enc = f"SELECT DEFAULT_CHARACTER_SET_NAME, DEFAULT_COLLATION_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = '{banco}';"
    r1 = subprocess.run(["mysql", "-N", "-B", "-e", sql_enc], capture_output=True, text=True)
    if r1.returncode == 0 and r1.stdout.strip():
        cols = r1.stdout.strip().split("\t")
        if len(cols) >= 2:
            charset, collate = cols[0], cols[1]

    sql_usr = (
        "SELECT User, Host, Select_priv, Insert_priv, Update_priv, Delete_priv, Create_priv, Drop_priv, Alter_priv "
        f"FROM mysql.db WHERE Db = '{banco}';"
    )
    r2 = subprocess.run(["mysql", "-N", "-B", "-e", sql_usr], capture_output=True, text=True)
    if r2.returncode == 0:
        for linha in r2.stdout.splitlines():
            cols = linha.split("\t")
            if len(cols) >= 9:
                u, h = cols[0].strip(), cols[1].strip()
                if u in ("root", "mysql", "mariadb.sys"):
                    continue
                tem_delete_ou_ddl = any(p == "Y" for p in cols[5:9])
                tem_insert_update = (cols[3] == "Y" or cols[4] == "Y")
                if tem_delete_ou_ddl:
                    priv = "ALL"
                elif tem_insert_update:
                    priv = "WRITE"
                else:
                    priv = "SELECT"
                usuarios.append({
                    "usuario": u,
                    "origem": h,
                    "privilegio": priv
                })

elif motor == "postgres":
    q_enc = f"SELECT pg_encoding_to_char(encoding), datcollate FROM pg_database WHERE datname = '{banco}';"
    r1 = subprocess.run(["su", "-", "postgres", "-c", f'psql -t -A -F "\t" -c "{q_enc}"'], capture_output=True, text=True)
    if r1.returncode == 0 and r1.stdout.strip():
        cols = r1.stdout.strip().split("\t")
        if len(cols) >= 2:
            charset, collate = cols[0], cols[1]

    q_usr = (
        "SELECT r.rolname, "
        f"CASE WHEN pg_catalog.has_database_privilege(r.rolname, '{banco}', 'CREATE') THEN 'ALL' ELSE 'CHECK' END "
        "FROM pg_roles r "
        "WHERE r.rolcanlogin = true AND r.rolname NOT IN ('postgres') "
        f"AND pg_catalog.has_database_privilege(r.rolname, '{banco}', 'CONNECT');"
    )
    r2 = subprocess.run(["su", "-", "postgres", "-c", f'psql -t -A -F "\t" -c "{q_usr}"'], capture_output=True, text=True)
    if r2.returncode == 0:
        for linha in r2.stdout.splitlines():
            cols = linha.split("\t")
            if len(cols) >= 2 and cols[0].strip():
                u = cols[0].strip()
                priv = cols[1].strip()
                if priv == "CHECK":
                    q_ins = (
                        "SELECT COALESCE(BOOL_OR(pg_catalog.has_table_privilege('" + u + "', c.oid, 'INSERT')), false) "
                        "FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace "
                        "WHERE n.nspname = 'public' AND c.relkind = 'r';"
                    )
                    r3 = subprocess.run(["su", "-", "postgres", "-c", f'psql -d {banco} -t -A -c "{q_ins}"'], capture_output=True, text=True)
                    priv = "WRITE" if (r3.returncode == 0 and r3.stdout.strip() == "t") else "SELECT"
                usuarios.append({
                    "usuario": u,
                    "origem": "local/tcp",
                    "privilegio": priv
                })

print(json.dumps({
    "charset": charset,
    "collate": collate,
    "usuarios": usuarios
}))
PY
