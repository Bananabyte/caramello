#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import json
import os
import re
import subprocess

os.environ["PATH"] = "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:" + os.environ.get("PATH", "")

PAUSADAS_FILE = "/etc/meu-painel-fw-pausadas.json"

motor = os.environ.get("PARAM_MOTOR", "ufw").strip().lower()
id_regra = os.environ.get("PARAM_ID_REGRA", "").strip()
inativa = os.environ.get("PARAM_INATIVA", "0").strip() == "1"
porta = os.environ.get("PARAM_PORTA", "").strip()
proto = os.environ.get("PARAM_PROTOCOLO", "").strip().lower()

if inativa:
    if os.path.exists(PAUSADAS_FILE):
        try:
            with open(PAUSADAS_FILE, "r", encoding="utf-8") as f:
                pausadas = json.load(f)
            restantes = [p for p in pausadas if not (p.get("id") == id_regra and p.get("motor") == motor)]
            with open(PAUSADAS_FILE, "w", encoding="utf-8") as f:
                json.dump(restantes, f, indent=2)
        except Exception:
            pass
    print("Regra inativa removida.")
    raise SystemExit(0)

if motor == "ufw":
    if not id_regra.isdigit():
        raise SystemExit("ID numérico da regra UFW inválido.")
    res = subprocess.run(["ufw", "--force", "delete", id_regra], capture_output=True, text=True)
    if res.returncode != 0:
        raise SystemExit(res.stderr.strip() or res.stdout.strip() or "Erro ao remover regra UFW.")
    print(f"Regra UFW #{id_regra} removida.")

elif motor == "firewalld":
    if id_regra.startswith("svc:"):
        svc = id_regra.split(":", 1)[1]
        if not re.match(r"^[a-zA-Z0-9_-]{1,32}$", svc):
            raise SystemExit("Serviço inválido.")
        cmd = ["firewall-cmd", "--permanent", f"--remove-service={svc}"]
    else:
        if not re.match(r"^[0-9:-]{1,15}$", porta) or proto not in ("tcp", "udp"):
            raise SystemExit("Porta/protocolo inválido para remoção.")
        porta_fmt = porta.replace(":", "-")
        cmd = ["firewall-cmd", "--permanent", f"--remove-port={porta_fmt}/{proto}"]

    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise SystemExit(res.stderr.strip() or "Erro ao remover regra Firewalld.")
    subprocess.run(["firewall-cmd", "--reload"], check=False)
    print("Regra Firewalld removida.")
else:
    raise SystemExit("Motor de firewall desconhecido.")
PY
