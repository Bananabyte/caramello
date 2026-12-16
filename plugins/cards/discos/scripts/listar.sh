#!/usr/bin/env bash
set -euo pipefail
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

python3 - << 'PY'
import json
import os
import subprocess

def format_bytes(num):
    try:
        n = float(num)
    except Exception:
        return "0 B"
    for unit in ("B", "KB", "MB", "GB", "TB"):
        if n < 1024.0 or unit == "TB":
            return f"{n:.1f} {unit}" if unit != "B" else f"{int(n)} B"
        n /= 1024.0
    return "0 B"

fstab_devs = set()
fstab_uuids = set()
fstab_ativo = os.path.isfile("/etc/fstab")
if fstab_ativo:
    try:
        with open("/etc/fstab", "r", encoding="utf-8", errors="ignore") as f:
            for line in f:
                s = line.strip()
                if not s or s.startswith("#"):
                    continue
                spec = s.split()[0]
                if spec.startswith("UUID="):
                    fstab_uuids.add(spec.split("=", 1)[1].strip('"'))
                elif spec.startswith("/dev/"):
                    fstab_devs.add(spec)
    except Exception:
        pass

swaps_ativos = set()
if os.path.isfile("/proc/swaps"):
    try:
        with open("/proc/swaps", "r", encoding="utf-8", errors="ignore") as f:
            for line in f.read().splitlines()[1:]:
                if line.strip():
                    swaps_ativos.add(line.split()[0])
    except Exception:
        pass

cmd = ["lsblk", "-J", "-b", "-o", "NAME,PATH,TYPE,SIZE,MODEL,FSTYPE,MOUNTPOINT,UUID,LABEL,ROTA"]
res = subprocess.run(cmd, capture_output=True, text=True, check=True)
data = json.loads(res.stdout or "{}")

PONTOS_SISTEMA = {"/", "/boot", "/boot/efi", "/usr", "/var", "/etc", "/home", "/opt"}
discos = []

for dev in data.get("blockdevices", []):
    if dev.get("type") != "disk":
        continue
    nome_disco = dev.get("name", "")
    if nome_disco.startswith(("loop", "ram", "zram", "sr", "fd")):
        continue

    particoes = []
    for child in dev.get("children", []) or []:
        if child.get("type") not in ("part", "lvm", "crypt"):
            continue
        pname = child.get("name", "")
        ppath = child.get("path") or f"/dev/{pname}"
        psize = child.get("size") or 0
        pfstype = (child.get("fstype") or "").lower()
        pmount = child.get("mountpoint") or ""
        puuid = child.get("uuid") or ""

        is_swap = pfstype == "swap" or pmount == "[SWAP]"
        swap_ativo = ppath in swaps_ativos if is_swap else False
        no_fstab = (ppath in fstab_devs) or (puuid and puuid in fstab_uuids)
        sistema = pmount in PONTOS_SISTEMA

        usado_str = ""
        uso_pct = 0
        if pmount and not is_swap and os.path.ismount(pmount):
            try:
                st = os.statvfs(pmount)
                total_b = st.f_blocks * st.f_frsize
                avail_b = st.f_bavail * st.f_frsize
                used_b = max(0, total_b - avail_b)
                usado_str = format_bytes(used_b)
                if total_b > 0:
                    uso_pct = int(round((used_b / total_b) * 100))
            except Exception:
                pass

        particoes.append({
            "nome": pname,
            "caminho": ppath,
            "fstype": "swap" if is_swap else pfstype,
            "tamanho": format_bytes(psize),
            "ponto_montagem": "" if is_swap else pmount,
            "usado": usado_str,
            "uso_percentual": uso_pct,
            "sistema": sistema,
            "swap_ativo": swap_ativo,
            "no_fstab": bool(no_fstab),
            "uuid": puuid
        })

    discos.append({
        "nome": nome_disco,
        "caminho": dev.get("path") or f"/dev/{nome_disco}",
        "modelo": (dev.get("model") or "").strip(),
        "tamanho": format_bytes(dev.get("size") or 0),
        "particoes": particoes
    })

print(json.dumps({
    "fstab_ativo": fstab_ativo,
    "discos": discos
}))
PY
