#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import os
import subprocess

motor = os.environ.get("PARAM_MOTOR", "").strip().lower()
acao = os.environ.get("PARAM_ACAO", "").strip().lower()

if motor not in ("mariadb", "postgres", "redis"):
    raise SystemExit("Motor de banco de dados inválido.")

if acao not in ("start", "stop", "restart"):
    raise SystemExit("Ação inválida (use start, stop ou restart).")

candidatos = {
    "mariadb": ["mariadb", "mysql"],
    "postgres": ["postgresql"],
    "redis": ["redis-server", "redis"]
}[motor]

executado = False
ultimo_erro = ""
for svc in candidatos:
    res = subprocess.run(["systemctl", acao, svc], capture_output=True, text=True)
    if res.returncode == 0:
        executado = True
        break
    ultimo_erro = res.stderr.strip()

if not executado:
    raise SystemExit(ultimo_erro or f"Não foi possível executar '{acao}' em {motor}.")

print(f"Serviço {motor}: '{acao}' executado com sucesso.")
PY
