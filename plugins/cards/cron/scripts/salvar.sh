#!/usr/bin/env bash
set -euo pipefail

INDICE="${PARAM_INDICE:--1}"
AGENDA_B64="${PARAM_AGENDA_B64:-}"
COMANDO_B64="${PARAM_COMANDO_B64:-}"
DESC_B64="${PARAM_DESC_B64:-}"

python3 - "$INDICE" "$AGENDA_B64" "$COMANDO_B64" "$DESC_B64" << 'PY'
import base64
import subprocess
import sys

idx = int(sys.argv[1])
agenda = " ".join(base64.b64decode(sys.argv[2]).decode("utf-8").strip().split())
comando = base64.b64decode(sys.argv[3]).decode("utf-8").strip().replace("\n", " ")
desc = base64.b64decode(sys.argv[4]).decode("utf-8").strip().replace("\n", " ") if sys.argv[4] else ""

if not agenda or not comando:
    sys.stderr.write("Agendamento e comando são obrigatórios.\n")
    sys.exit(1)

nova_linha = f"{agenda} {comando}"
if desc:
    nova_linha += f" # {desc}"

res = subprocess.run(["crontab", "-l"], capture_output=True, text=True)
linhas = res.stdout.splitlines() if res.returncode == 0 else []

if 0 <= idx < len(linhas):
    preservar_pausa = linhas[idx].lstrip().startswith("#")
    linhas[idx] = ("# " + nova_linha) if preservar_pausa else nova_linha
else:
    linhas.append(nova_linha)

conteudo = "\n".join(linhas).strip() + "\n"
subprocess.run(["crontab", "-"], input=conteudo, text=True, check=True)
PY
