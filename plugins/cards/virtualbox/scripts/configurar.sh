#!/usr/bin/env bash
set -euo pipefail
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

python3 - << 'PY'
import base64
import os
import re
import subprocess

user = os.environ.get("PARAM_VBOX_USER", "root").strip()
vm_id = os.environ.get("PARAM_VM_ID", "").strip()
cpus = int(os.environ.get("PARAM_CPUS", "2"))
ram_mb = int(os.environ.get("PARAM_RAM_MB", "2048"))
rede_modo = os.environ.get("PARAM_REDE_MODO", "bridged").strip()
rede_iface = os.environ.get("PARAM_REDE_IFACE", "").strip()
vrde_porta = int(os.environ.get("PARAM_VRDE_PORTA", "0"))
iso_path = base64.b64decode(os.environ.get("PARAM_ISO_B64", "")).decode("utf-8", errors="ignore").strip()

if not re.match(r"^[a-zA-Z0-9._-]{1,64}$", vm_id):
    raise SystemExit("UUID de VM inválido.")

def run_vb(args, strict=True):
    cmd = ["VBoxManage"] + args if (user == "root" or os.geteuid() != 0) else ["runuser", "-u", user, "--", "VBoxManage"] + args
    r = subprocess.run(cmd, capture_output=True, text=True)
    if strict and r.returncode != 0:
        raise SystemExit(r.stderr.strip() or r.stdout.strip() or "Erro ao aplicar configuração.")
    return r

info = run_vb(["showvminfo", vm_id, "--machinereadable"])
rodando = 'VMState="running"' in info.stdout

if not rodando:
    mod_args = ["modifyvm", vm_id, "--cpus", str(cpus), "--memory", str(ram_mb), "--nic1", rede_modo]
    if rede_modo == "bridged" and rede_iface:
        mod_args += ["--bridgeadapter1", rede_iface]
    if vrde_porta > 0:
        mod_args += ["--vrde", "on", "--vrdeport", str(vrde_porta)]
    else:
        mod_args += ["--vrde", "off"]
    run_vb(mod_args)

# Descobrir controladora DVD existente (IDE ou SATA)
ctl_dvd = "IDE"
port_dvd = "0"
dev_dvd = "0"
for line in info.stdout.splitlines():
    if ".iso" in line.lower() or "emptydrive" in line.lower():
        m = re.match(r'^"([^"]+)-(\d+)-(\d+)"=', line)
        if m:
            ctl_dvd, port_dvd, dev_dvd = m.group(1), m.group(2), m.group(3)
            break

if iso_path:
    if not os.path.isfile(iso_path):
        raise SystemExit(f"Arquivo ISO não encontrado: {iso_path}")
    run_vb(["storageattach", vm_id, "--storagectl", ctl_dvd, "--port", port_dvd, "--device", dev_dvd, "--type", "dvddrive", "--medium", iso_path], strict=False)
else:
    run_vb(["storageattach", vm_id, "--storagectl", ctl_dvd, "--port", port_dvd, "--device", dev_dvd, "--type", "dvddrive", "--medium", "emptydrive"], strict=False)

print("Configuração salva.")
PY
