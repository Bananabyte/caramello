#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import grp
import os
import re
import subprocess

grupo = os.environ.get("PARAM_GRUPO", "").strip().lower()
gid_str = os.environ.get("PARAM_GID", "").strip()

if not re.match(r"^[a-z_][a-z0-9_-]{0,31}$", grupo):
    raise SystemExit("Nome de grupo inválido (use apenas letras minúsculas, números, _ ou -).")

try:
    grp.getgrnam(grupo)
    raise SystemExit(f"O grupo '{grupo}' já existe no sistema.")
except KeyError:
    pass

cmd = ["groupadd"]
if gid_str:
    if not gid_str.isdigit():
        raise SystemExit("GID inválido.")
    gid = int(gid_str)
    if gid < 100 or gid > 60000:
        raise SystemExit("Informe um GID entre 100 e 60000.")
    cmd.extend(["-g", str(gid)])

cmd.append(grupo)
res = subprocess.run(cmd, capture_output=True, text=True)
if res.returncode != 0:
    raise SystemExit(res.stderr.strip() or f"Erro ao criar o grupo '{grupo}'.")

print(f"Grupo '{grupo}' criado com sucesso.")
PY
