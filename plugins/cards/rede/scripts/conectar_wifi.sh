#!/usr/bin/env bash
set -euo pipefail

IFACE="${PARAM_INTERFACE:-}"
SSID_B64="${PARAM_SSID_B64:-}"
SENHA_B64="${PARAM_SENHA_B64:-}"

if [[ -z "$IFACE" || ! "$IFACE" =~ ^[a-zA-Z0-9._-]{1,32}$ ]]; then
  echo "Interface Wi-Fi inválida." >&2
  exit 1
fi

if [[ -z "$SSID_B64" ]]; then
  echo "SSID não informado." >&2
  exit 1
fi

python3 - "$IFACE" "$SSID_B64" "$SENHA_B64" << 'PY'
import base64
import subprocess
import sys

iface = sys.argv[1]
ssid = base64.b64decode(sys.argv[2]).decode("utf-8").strip()
senha = base64.b64decode(sys.argv[3]).decode("utf-8") if sys.argv[3] else ""

if not ssid:
    raise SystemExit("Nome da rede Wi-Fi inválido.")

cmd = ["nmcli", "device", "wifi", "connect", ssid, "ifname", iface]
if senha:
    cmd.extend(["password", senha])

res = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
if res.returncode != 0:
    raise SystemExit(res.stderr.strip() or res.stdout.strip() or "Falha ao conectar na rede Wi-Fi.")

print(f"Conectado com sucesso à rede '{ssid}' em {iface}.")
PY
