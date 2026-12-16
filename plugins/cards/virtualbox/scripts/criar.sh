#!/usr/bin/env bash
set -euo pipefail
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

python3 - << 'PY'
import base64
import os
import pwd
import re
import subprocess

user = os.environ.get("PARAM_VBOX_USER", "root").strip()
nome = base64.b64decode(os.environ.get("PARAM_NOME_B64", "")).decode("utf-8", errors="ignore").strip()
ostype = os.environ.get("PARAM_OSTYPE", "Debian_64").strip()
cpus = int(os.environ.get("PARAM_CPUS", "2"))
ram_mb = int(os.environ.get("PARAM_RAM_MB", "2048"))
disco_gb = int(os.environ.get("PARAM_DISCO_GB", "25"))
rede_modo = os.environ.get("PARAM_REDE_MODO", "bridged").strip()
rede_iface = os.environ.get("PARAM_REDE_IFACE", "").strip()
iso_path = base64.b64decode(os.environ.get("PARAM_ISO_B64", "")).decode("utf-8", errors="ignore").strip()
vrde_porta = int(os.environ.get("PARAM_VRDE_PORTA", "0"))

if not nome or not re.match(r"^[a-zA-Z0-9._ -]{1,50}$", nome):
    raise SystemExit("Nome de VM inválido.")
if not re.match(r"^[a-zA-Z0-9_]{2,32}$", ostype):
    raise SystemExit("Tipo de SO inválido.")
if cpus < 1 or cpus > 64 or ram_mb < 256 or disco_gb < 4:
    raise SystemExit("Valores de CPU, RAM ou Disco fora do limite permitido.")

pw = pwd.getpwnam(user)
vm_dir = os.path.join(pw.pw_dir, "VirtualBox VMs", nome)
vdi_path = os.path.join(vm_dir, f"{nome}.vdi")

def run_vb(args):
    cmd = ["VBoxManage"] + args if (user == "root" or os.geteuid() != 0) else ["runuser", "-u", user, "--", "VBoxManage"] + args
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit(r.stderr.strip() or r.stdout.strip() or "Erro no VBoxManage")

run_vb(["createvm", "--name", nome, "--ostype", ostype, "--register"])
mod_args = [
    "modifyvm", nome,
    "--cpus", str(cpus),
    "--memory", str(ram_mb),
    "--vram", "16",
    "--acpi", "on",
    "--ioapic", "on",
    "--boot1", "dvd",
    "--boot2", "disk",
    "--boot3", "none",
    "--nic1", rede_modo
]
if rede_modo == "bridged" and rede_iface:
    mod_args += ["--bridgeadapter1", rede_iface]

if vrde_porta > 0:
    mod_args += ["--vrde", "on", "--vrdeport", str(vrde_porta)]
else:
    mod_args += ["--vrde", "off"]

run_vb(mod_args)
run_vb(["createmedium", "disk", "--filename", vdi_path, "--size", str(disco_gb * 1024), "--format", "VDI"])
run_vb(["storagectl", nome, "--name", "SATA", "--add", "sata", "--controller", "IntelAhci"])
run_vb(["storageattach", nome, "--storagectl", "SATA", "--port", "0", "--device", "0", "--type", "hdd", "--medium", vdi_path])

run_vb(["storagectl", nome, "--name", "IDE", "--add", "ide"])
if iso_path and os.path.isfile(iso_path):
    run_vb(["storageattach", nome, "--storagectl", "IDE", "--port", "0", "--device", "0", "--type", "dvddrive", "--medium", iso_path])
else:
    run_vb(["storageattach", nome, "--storagectl", "IDE", "--port", "0", "--device", "0", "--type", "dvddrive", "--medium", "emptydrive"])

print(f"VM '{nome}' criada com sucesso.")
PY
