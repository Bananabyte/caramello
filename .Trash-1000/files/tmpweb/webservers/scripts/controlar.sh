#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import os
import subprocess

servidor = os.environ.get("PARAM_SERVIDOR", "").strip().lower()
acao = os.environ.get("PARAM_ACAO", "").strip().lower()

if servidor not in ("nginx", "apache2", "openlitespeed"):
    raise SystemExit("Servidor web inválido.")

if acao not in ("start", "stop", "restart"):
    raise SystemExit("Ação inválida (use start, stop ou restart).")

if servidor in ("nginx", "apache2"):
    res = subprocess.run(["systemctl", acao, servidor], capture_output=True, text=True)
    if res.returncode != 0:
        raise SystemExit(res.stderr.strip() or f"Erro ao executar {acao} em {servidor}.")
else:
    res = subprocess.run(["systemctl", acao, "lsws"], capture_output=True, text=True)
    if res.returncode != 0:
        ols_ctrl = "/usr/local/lsws/bin/lswsctrl"
        if os.path.exists(ols_ctrl):
            res2 = subprocess.run([ols_ctrl, acao], capture_output=True, text=True)
            if res2.returncode != 0:
                raise SystemExit(res2.stderr.strip() or res2.stdout.strip() or f"Erro ao executar {acao} no OpenLiteSpeed.")
        else:
            raise SystemExit(res.stderr.strip() or f"Erro ao executar {acao} no OpenLiteSpeed.")

print(f"{servidor}: ação '{acao}' executada com sucesso.")
PY
