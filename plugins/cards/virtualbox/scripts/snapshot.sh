#!/usr/bin/env bash
set -euo pipefail
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

python3 - << 'PY'
import base64
import json
import os
import re
import subprocess

user = os.environ.get("PARAM_VBOX_USER", "root").strip()
vm_id = os.environ.get("PARAM_VM_ID", "").strip()
acao = os.environ.get("PARAM_ACAO", "listar").strip()

if not re.match(r"^[a-zA-Z0-9._-]{1,64}$", vm_id):
    raise SystemExit("UUID inválido.")

def run_vb(args):
    cmd = ["VBoxManage"] + args if (user == "root" or os.geteuid() != 0) else ["runuser", "-u", user, "--", "VBoxManage"] + args
    return subprocess.run(cmd, capture_output=True, text=True)

if acao == "listar":
    r = run_vb(["snapshot", vm_id, "list", "--machinereadable"])
    snaps = []
    nomes = {}
    uuids = {}
    for line in r.stdout.splitlines():
        m_n = re.match(r'^SnapshotName(?:-\d+)*="(.+)"$', line.strip())
        if m_n:
            chave = line.split("=")[0].replace("SnapshotName", "")
            nomes[chave] = m_n.group(1)
        m_u = re.match(r'^SnapshotUUID(?:-\d+)*="([0-9a-fA-F-]+)"$', line.strip())
        if m_u:
            chave = line.split("=")[0].replace("SnapshotUUID", "")
            uuids[chave] = m_u.group(1)
    for k, u in uuids.items():
        snaps.append({"uuid": u, "nome": nomes.get(k, u)})
    print(json.dumps(snaps))

elif acao == "criar":
    nome = base64.b64decode(os.environ.get("PARAM_SNAP_B64", "")).decode("utf-8", errors="ignore").strip()
    if not nome:
        raise SystemExit("Nome de snapshot obrigatório.")
    r = run_vb(["snapshot", vm_id, "take", nome])
    if r.returncode != 0:
        raise SystemExit(r.stderr.strip() or "Falha ao criar snapshot.")

elif acao == "restaurar":
    snap_id = os.environ.get("PARAM_SNAP_ID", "").strip()
    r = run_vb(["snapshot", vm_id, "restore", snap_id])
    if r.returncode != 0:
        raise SystemExit(r.stderr.strip() or "Falha ao restaurar snapshot.")

elif acao == "excluir":
    snap_id = os.environ.get("PARAM_SNAP_ID", "").strip()
    r = run_vb(["snapshot", vm_id, "delete", snap_id])
    if r.returncode != 0:
        raise SystemExit(r.stderr.strip() or "Falha ao excluir snapshot.")
PY
