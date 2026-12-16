#!/usr/bin/env bash
set -euo pipefail

IFACE="${PARAM_INTERFACE:-}"
if [[ -z "$IFACE" || ! "$IFACE" =~ ^[a-zA-Z0-9._-]{1,32}$ ]]; then
  echo "Interface Wi-Fi inválida." >&2
  exit 1
fi

python3 - "$IFACE" << 'PY'
import json
import subprocess
import sys

iface = sys.argv[1]
res = subprocess.run(
    ["nmcli", "-t", "-f", "IN-USE,SSID,SIGNAL,SECURITY", "device", "wifi", "list", "ifname", iface, "--rescan", "yes"],
    capture_output=True, text=True, timeout=20
)

redes = {}
for linha in res.stdout.splitlines():
    partes = linha.split(":")
    if len(partes) < 4:
        continue
    ativo = partes[0].strip() == "*"
    seg = partes[-1].strip() or "Aberta"
    try:
        sinal = int(partes[-2].strip())
    except ValueError:
        sinal = 0
    ssid = ":".join(partes[1:-2]).strip()
    if not ssid:
        continue
    if ssid not in redes or sinal > redes[ssid]["sinal"] or ativo:
        redes[ssid] = {
            "ssid": ssid,
            "sinal": sinal,
            "seguranca": seg,
            "ativo": ativo
        }

lista = sorted(redes.values(), key=lambda x: (not x["ativo"], -x["sinal"], x["ssid"].lower()))
print(json.dumps(lista))
PY
