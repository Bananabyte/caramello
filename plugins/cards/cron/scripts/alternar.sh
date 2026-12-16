#!/usr/bin/env bash
set -euo pipefail

INDICE="${PARAM_INDICE:--1}"

python3 - "$INDICE" << 'PY'
import subprocess
import sys

idx = int(sys.argv[1])
res = subprocess.run(["crontab", "-l"], capture_output=True, text=True)
linhas = res.stdout.splitlines() if res.returncode == 0 else []

if 0 <= idx < len(linhas):
    s = linhas[idx].lstrip()
    if s.startswith("#"):
        linhas[idx] = s.lstrip("#").lstrip()
    else:
        linhas[idx] = "# " + s

conteudo = ("\n".join(linhas).strip() + "\n") if linhas else ""
subprocess.run(["crontab", "-"], input=conteudo, text=True, check=True)
PY
