#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import json
import re
import shutil
import subprocess

if not shutil.which("crontab"):
    print(json.dumps({"instalado": False, "tarefas": []}))
    raise SystemExit(0)

res = subprocess.run(["crontab", "-l"], capture_output=True, text=True)
linhas = res.stdout.splitlines() if res.returncode == 0 else []

padrao = re.compile(r"^(#\s*)?(@[a-zA-Z]+|(?:[0-9*/,-]+\s+){4}[0-9*/,-]+)\s+(.+)$")
tarefas = []

for idx, raw in enumerate(linhas):
    s = raw.strip()
    if not s:
        continue
    if s.startswith("#") and not padrao.match(s):
        continue
    m = padrao.match(s)
    if not m:
        continue

    comentado, agenda, resto = m.groups()
    ativo = comentado is None
    descricao = ""
    comando = resto.strip()

    if " # " in comando:
        partes = comando.rsplit(" # ", 1)
        comando = partes[0].strip()
        descricao = partes[1].strip()

    tarefas.append({
        "indice": idx,
        "ativo": ativo,
        "agenda": " ".join(agenda.split()),
        "comando": comando,
        "descricao": descricao
    })

print(json.dumps({"instalado": True, "tarefas": tarefas}))
PY
