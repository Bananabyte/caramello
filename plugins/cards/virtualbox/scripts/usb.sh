#!/usr/bin/env bash
set -euo pipefail
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

python3 - << 'PY'
import json
import os
import re
import subprocess

user = os.environ.get("PARAM_VBOX_USER", "root").strip()
vm_id = os.environ.get("PARAM_VM_ID", "").strip()
acao = os.environ.get("PARAM_ACAO", "listar").strip()
usb_uuid = os.environ.get("PARAM_USB_UUID", "").strip()

def run_vb(args):
    cmd = ["VBoxManage"] + args if (user == "root" or os.geteuid() != 0) else ["runuser", "-u", user, "--", "VBoxManage"] + args
    return subprocess.run(cmd, capture_output=True, text=True)

if acao == "listar":
    r = run_vb(["list", "usbhost"])
    devs = []
    atual = {}
    for line in r.stdout.splitlines():
        line = line.strip()
        if line.startswith("UUID:"):
            if atual.get("uuid"):
                devs.append(atual)
            atual = {"uuid": line.split(":", 1)[1].strip(), "produto": "", "estado": ""}
        elif line.startswith("Product:"):
            atual["produto"] = line.split(":", 1)[1].strip()
        elif line.startswith("Current State:"):
            atual["estado"] = line.split(":", 1)[1].strip()
    if atual.get("uuid"):
        devs.append(atual)
    print(json.dumps(devs))

elif acao == "anexar":
    if not re.match(r"^[0-9a-fA-F-]{8,64}$", usb_uuid):
        raise SystemExit("UUID USB inválido.")
    r = run_vb(["controlvm", vm_id, "usbattach", usb_uuid])
    if r.returncode != 0:
        raise SystemExit(r.stderr.strip() or "Erro ao anexar dispositivo USB.")

elif acao == "desanexar":
    if not re.match(r"^[0-9a-fA-F-]{8,64}$", usb_uuid):
        raise SystemExit("UUID USB inválido.")
    r = run_vb(["controlvm", vm_id, "usbdetach", usb_uuid])
    if r.returncode != 0:
        raise SystemExit(r.stderr.strip() or "Erro ao desanexar dispositivo USB.")
PY
