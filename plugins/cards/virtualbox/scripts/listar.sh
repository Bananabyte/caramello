#!/usr/bin/env bash
set -euo pipefail
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

python3 - << 'PY'
import json
import os
import pwd
import re
import shutil
import subprocess

vbox_bin = shutil.which("VBoxManage") or ("/usr/bin/VBoxManage" if os.path.exists("/usr/bin/VBoxManage") else "")
if not vbox_bin:
    print(json.dumps({"instalado": False}))
    raise SystemExit(0)

# Descobrir usuários humanos com pasta VirtualBox VMs ou UID >= 1000
usuarios = []
usuario_com_vms = ""
for p in pwd.getpwall():
    if p.pw_uid >= 1000 and p.pw_name != "nobody" and os.path.isdir(p.pw_dir):
        usuarios.append(p.pw_name)
        if os.path.isdir(os.path.join(p.pw_dir, "VirtualBox VMs")) and not usuario_com_vms:
            usuario_com_vms = p.pw_name

if not usuarios:
    usuarios = ["root"]

param_user = os.environ.get("PARAM_VBOX_USER", "").strip()
if param_user and param_user in usuarios:
    usuario_ativo = param_user
elif usuario_com_vms:
    usuario_ativo = usuario_com_vms
else:
    usuario_ativo = usuarios[0]

def run_vbox(args):
    if usuario_ativo == "root" or os.geteuid() != 0:
        cmd = [vbox_bin] + args
    else:
        cmd = ["runuser", "-u", usuario_ativo, "--", vbox_bin] + args
    return subprocess.run(cmd, capture_output=True, text=True, timeout=15)

# Interfaces físicas do host para modo Bridge
interfaces_host = []
r_ip = subprocess.run(["ip", "-o", "-4", "addr", "show"], capture_output=True, text=True)
for line in r_ip.stdout.splitlines():
    parts = line.split()
    if len(parts) >= 2:
        ifname = parts[1]
        if ifname != "lo" and not ifname.startswith(("veth", "docker", "virbr", "vboxnet")) and ifname not in interfaces_host:
            interfaces_host.append(ifname)

r_list = run_vbox(["list", "vms"])
r_run = run_vbox(["list", "runningvms"])
running_uuids = set(re.findall(r"\{([0-9a-fA-F-]+)\}", r_run.stdout))

vms = []
for line in r_list.stdout.splitlines():
    m = re.match(r'^"(.+)"\s+\{([0-9a-fA-F-]+)\}$', line.strip())
    if not m:
        continue
    nome, uuid = m.group(1), m.group(2)
    info_r = run_vbox(["showvminfo", uuid, "--machinereadable"])
    kv = {}
    for iline in info_r.stdout.splitlines():
        if "=" in iline:
            k, v = iline.split("=", 1)
            kv[k.strip()] = v.strip().strip('"')

    estado = kv.get("VMState", "poweroff")
    if uuid in running_uuids:
        estado = "running"

    vrde_on = kv.get("vrde", "off") == "on"
    vrde_porta = int(kv.get("vrdeport", "0")) if vrde_on and kv.get("vrdeport", "0").isdigit() else 0

    iso_atual = ""
    for k, v in kv.items():
        if v.lower().endswith(".iso") and os.path.exists(v):
            iso_atual = v
            break

    vms.append({
        "nome": nome,
        "uuid": uuid,
        "estado": estado,
        "ostype": kv.get("ostype", ""),
        "cpus": int(kv.get("cpus", "1")) if kv.get("cpus", "1").isdigit() else 1,
        "ram_mb": int(kv.get("memory", "1024")) if kv.get("memory", "1024").isdigit() else 1024,
        "rede_modo": kv.get("nic1", "nat"),
        "rede_iface": kv.get("bridgeadapter1", ""),
        "vrde_porta": vrde_porta,
        "iso_atual": iso_atual
    })

print(json.dumps({
    "instalado": True,
    "usuario_ativo": usuario_ativo,
    "usuarios_disponiveis": usuarios,
    "interfaces_host": interfaces_host,
    "vms": vms
}))
PY
