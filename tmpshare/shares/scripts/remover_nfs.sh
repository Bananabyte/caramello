#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import os
import subprocess

caminho = os.environ.get("PARAM_CAMINHO", "").strip()
rede = os.environ.get("PARAM_REDE", "").strip()

if not caminho or not rede:
    raise SystemExit("Parâmetros CAMINHO e REDE são obrigatórios.")

norm = os.path.normpath(caminho)
exports_file = "/etc/exports"
if not os.path.isfile(exports_file):
    raise SystemExit("Arquivo /etc/exports não encontrado.")

with open(exports_file, "r", encoding="utf-8") as f:
    linhas = f.readlines()

novas_linhas = []
removido = False
for linha in linhas:
    s = linha.strip()
    if s and not s.startswith("#"):
        partes = s.split()
        if len(partes) >= 2 and partes[0] == norm and partes[1].startswith(f"{rede}("):
            removido = True
            continue
    novas_linhas.append(linha)

if not removido:
    raise SystemExit("Entrada NFS não encontrada em /etc/exports.")

with open(exports_file, "w", encoding="utf-8") as f:
    f.writelines(novas_linhas)

res = subprocess.run(["exportfs", "-ra"], capture_output=True, text=True)
if res.returncode != 0:
    raise SystemExit(res.stderr.strip() or "Erro ao atualizar exportfs.")

print(f"Compartilhamento NFS {norm} ({rede}) removido com sucesso.")
PY
