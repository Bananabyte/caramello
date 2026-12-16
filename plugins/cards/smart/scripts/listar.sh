#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import json
import os
import shutil
import subprocess

smartctl = shutil.which("smartctl")
if not smartctl:
    for p in ("/usr/sbin/smartctl", "/usr/bin/smartctl"):
        if os.path.isfile(p) and os.access(p, os.X_OK):
            smartctl = p
            break

if not smartctl:
    print(json.dumps({"instalado": False, "daemon_ativo": False, "discos": []}))
    raise SystemExit(0)

daemon_ativo = False
if shutil.which("systemctl"):
    for svc in ("smartmontools", "smartd"):
        r_d = subprocess.run(["systemctl", "is-active", svc], capture_output=True, text=True)
        if r_d.stdout.strip() == "active":
            daemon_ativo = True
            break

r_ls = subprocess.run(["lsblk", "-J", "-d", "-o", "NAME,MODEL,SERIAL,TRAN,TYPE,ROTA"], capture_output=True, text=True)
discos_lsblk = []
if r_ls.returncode == 0:
    try:
        obj = json.loads(r_ls.stdout)
        for b in obj.get("blockdevices", []):
            if b.get("type") == "disk" and not str(b.get("name", "")).startswith(("loop", "ram", "zram", "sr")):
                discos_lsblk.append(b)
    except Exception:
        pass

discos = []
for b in discos_lsblk:
    dev = f"/dev/{b['name']}"
    tran = (b.get("tran") or "").upper()
    if "nvme" in b["name"]:
        tipo = "NVMe"
    elif tran:
        tipo = tran
    else:
        tipo = "HDD" if b.get("rota") else "SSD/Virt"

    modelo_ls = (b.get("model") or "").strip()
    serial_ls = (b.get("serial") or "").strip()

    r_sm = subprocess.run([smartctl, "-j", "-a", dev], capture_output=True, text=True)
    sm = {}
    try:
        sm = json.loads(r_sm.stdout)
    except Exception:
        sm = {}

    smart_support = sm.get("smart_support", {})
    suportado = bool(smart_support.get("available") or smart_support.get("enabled"))

    modelo = (sm.get("model_name") or modelo_ls or "Disco").strip()
    serial = (sm.get("serial_number") or serial_ls or "N/A").strip()

    if "QEMU" in modelo.upper() or "VBOX" in modelo.upper() or "VMWARE" in modelo.upper() or "VIRTUAL" in modelo.upper():
        tipo = "Virtualizado"

    temp = None
    if isinstance(sm.get("temperature"), dict):
        temp = sm["temperature"].get("current")

    horas = None
    if isinstance(sm.get("power_on_time"), dict):
        horas = sm["power_on_time"].get("hours")

    passed = None
    if isinstance(sm.get("smart_status"), dict):
        passed = sm["smart_status"].get("passed")

    percentual_saude = None
    aviso_extra = ""
    nvme_log = sm.get("nvme_smart_health_information_log", {})
    if isinstance(nvme_log, dict) and "percentage_used" in nvme_log:
        usado = int(nvme_log.get("percentage_used", 0))
        percentual_saude = max(0, min(100, 100 - usado))

    ata_attrs = sm.get("ata_smart_attributes", {}).get("table", [])
    if isinstance(ata_attrs, list):
        for attr in ata_attrs:
            aid = attr.get("id")
            raw_val = attr.get("raw", {}).get("value", 0)
            if aid in (5, 197, 198) and isinstance(raw_val, int) and raw_val > 0:
                aviso_extra = "Setores realocados"
                break

    if not suportado and passed is None:
        nivel = "muted"
        saude_texto = "Virtualizado / N/A"
    elif passed is False:
        nivel = "critico"
        saude_texto = "FALHA CRÍTICA"
    elif aviso_extra:
        nivel = "alerta"
        saude_texto = f"ATENÇÃO ({aviso_extra})"
    elif percentual_saude is not None and percentual_saude <= 15:
        nivel = "alerta"
        saude_texto = f"DESGASTE ({percentual_saude}%)"
    elif passed is True:
        nivel = "ok"
        saude_texto = f"SAUDÁVEL ({percentual_saude}%)" if percentual_saude is not None else "SAUDÁVEL (100%)"
    else:
        nivel = "muted"
        saude_texto = "N/A"

    discos.append({
        "dispositivo": dev,
        "tipo": tipo,
        "modelo": modelo,
        "serial": serial,
        "temperatura": temp,
        "horas": horas,
        "suportado": suportado,
        "nivel": nivel,
        "saude_texto": saude_texto
    })

print(json.dumps({
    "instalado": True,
    "daemon_ativo": daemon_ativo,
    "discos": discos
}))
PY
