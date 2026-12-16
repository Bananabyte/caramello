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

if motor != "mariadb":
    raise SystemExit("Alteração de Charset/Collation após criação é suportada apenas no MariaDB/MySQL.")

if not re.match(r"^[a-zA-Z0-9_]{1,48}$", banco):
    raise SystemExit("Nome de banco inválido.")

proibidos = {"mysql", "information_schema", "performance_schema", "sys"}
if banco.lower() in proibidos:
    raise SystemExit("Banco interno do sistema não pode ser alterado.")

if not re.match(r"^[a-zA-Z0-9_]{1,24}$", charset):
    raise SystemExit("Charset inválido.")

if not re.match(r"^[a-zA-Z0-9_]{1,48}$", collate):
    raise SystemExit("Collation inválida.")

sql = f"ALTER DATABASE `{banco}` CHARACTER SET {charset} COLLATE {collate};"
res = subprocess.run(["mysql", "-e", sql], capture_output=True, text=True)
if res.returncode != 0:
    raise SystemExit(res.stderr.strip() or "Erro ao atualizar Charset e Collation do banco.")

print(f"Charset ({charset}) e Collation ({collate}) atualizados no banco '{banco}'.")
PY
