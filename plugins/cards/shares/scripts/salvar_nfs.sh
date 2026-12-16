#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import os
import re
import subprocess

caminho = os.environ.get("PARAM_CAMINHO", "").strip()
rede = os.environ.get("PARAM_REDE", "*").strip()
perm = os.environ.get("PARAM_PERMISSAO", "rw").strip()
caminho_antigo = os.environ.get("PARAM_CAMINHO_ANTIGO", "").strip()
rede_antiga = os.environ.get("PARAM_REDE_ANTIGA", "").strip()

proibidos = {"/", "/boot", "/etc", "/var", "/usr", "/bin", "/sbin", "/lib", "/lib64", "/root"}
norm = os.path.normpath(caminho)
if not norm.startswith("/") or norm in proibidos:
    raise SystemExit("Diretório inválido ou protegido pelo sistema.")

if not re.match(r"^(\*|[a-zA-Z0-9./_-]{1,64})$", rede):
    raise SystemExit("Endereço de rede/host NFS inválido.")

if perm not in ("rw", "ro"):
    raise SystemExit("Permissão NFS inválida (use rw ou ro).")

os.makedirs(norm, exist_ok=True)

exports_file = "/etc/exports"
linhas = []
if os.path.isfile(exports_file):
    with open(exports_file, "r", encoding="utf-8") as f:
        linhas = f.readlines()

opcoes = f"{perm},sync,no_subtree_check"
nova_entrada = f"{norm} {rede}({opcoes})\n"

norm_antigo = os.path.normpath(caminho_antigo) if caminho_antigo else ""

novas_linhas = []
for linha in linhas:
    s = linha.strip()
    if s and not s.startswith("#"):
        partes = s.split()
        if len(partes) >= 2:
            if partes[0] == norm and partes[1].startswith(f"{rede}("):
                continue
            if norm_antigo and rede_antiga and partes[0] == norm_antigo and partes[1].startswith(f"{rede_antiga}("):
                continue
    novas_linhas.append(linha)

novas_linhas.append(nova_entrada)

with open(exports_file, "w", encoding="utf-8") as f:
    f.writelines(novas_linhas)

res = subprocess.run(["exportfs", "-ra"], capture_output=True, text=True)
if res.returncode != 0:
    raise SystemExit(res.stderr.strip() or "Erro ao aplicar exportfs -ra.")

subprocess.run(["systemctl", "restart", "nfs-kernel-server"], check=False)
print(f"Exportação NFS {norm} -> {rede} ({perm}) salva com sucesso.")
PY
