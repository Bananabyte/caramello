#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import json
import os
import re
import subprocess
import time

os.environ["PATH"] = "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:" + os.environ.get("PATH", "")

PAUSADAS_FILE = "/etc/meu-painel-fw-pausadas.json"

motor = os.environ.get("PARAM_MOTOR", "ufw").strip().lower()
acao_regra = os.environ.get("PARAM_ACAO_REGRA", "").strip().lower()
id_regra = os.environ.get("PARAM_ID_REGRA", "").strip()
acao = os.environ.get("PARAM_ACAO", "allow").strip().lower()
porta = os.environ.get("PARAM_PORTA", "").strip()
proto = os.environ.get("PARAM_PROTOCOLO", "tcp").strip().lower()
origem = os.environ.get("PARAM_ORIGEM", "any").strip()

def ler_pausadas():
    if not os.path.exists(PAUSADAS_FILE):
        return []
    try:
        with open(PAUSADAS_FILE, "r", encoding="utf-8") as f:
            dados = json.load(f)
            return dados if isinstance(dados, list) else []
    except Exception:
        return []

def salvar_pausadas(lista):
    with open(PAUSADAS_FILE, "w", encoding="utf-8") as f:
        json.dump(lista, f, indent=2)

def aplicar_no_firewall(motor_fw, acao_fw, porta_fw, proto_fw, origem_fw):
    if acao_fw not in ("allow", "deny"):
        acao_fw = "allow"
    if not re.match(r"^[a-zA-Z0-9:_-]{1,32}$", porta_fw):
        raise SystemExit("Porta ou serviço inválido.")
    if proto_fw not in ("tcp", "udp", "any", "svc"):
        proto_fw = "tcp"
    if origem_fw != "any" and not re.match(r"^[0-9a-fA-F.:/]{3,45}$", origem_fw):
        raise SystemExit("IP ou sub-rede de origem inválido.")

    if motor_fw == "ufw":
        alvo = porta_fw if proto_fw in ("any", "svc") else f"{porta_fw}/{proto_fw}"
        if origem_fw == "any":
            cmd = ["ufw", acao_fw, alvo]
        else:
            cmd = ["ufw", acao_fw, "from", origem_fw, "to", "any", "port", porta_fw]
            if proto_fw in ("tcp", "udp"):
                cmd.extend(["proto", proto_fw])
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0:
            raise SystemExit(res.stderr.strip() or res.stdout.strip() or "Erro ao reativar regra UFW.")
    elif motor_fw == "firewalld":
        if proto_fw == "svc" or not re.match(r"^[0-9:-]+$", porta_fw):
            cmd = ["firewall-cmd", "--permanent", f"--add-service={porta_fw}"]
        else:
            p_fmt = porta_fw.replace(":", "-")
            p_use = "tcp" if proto_fw == "any" else proto_fw
            cmd = ["firewall-cmd", "--permanent", f"--add-port={p_fmt}/{p_use}"]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0:
            raise SystemExit(res.stderr.strip() or "Erro ao reativar regra Firewalld.")
        subprocess.run(["firewall-cmd", "--reload"], check=False)

if acao_regra == "inativar":
    if motor == "ufw":
        if not id_regra.isdigit():
            raise SystemExit("ID numérico da regra UFW inválido.")
        res = subprocess.run(["ufw", "--force", "delete", id_regra], capture_output=True, text=True)
        if res.returncode != 0:
            raise SystemExit(res.stderr.strip() or res.stdout.strip() or "Erro ao inativar regra UFW.")
    elif motor == "firewalld":
        if id_regra.startswith("svc:"):
            svc = id_regra.split(":", 1)[1]
            cmd = ["firewall-cmd", "--permanent", f"--remove-service={svc}"]
        else:
            p_fmt = porta.replace(":", "-")
            cmd = ["firewall-cmd", "--permanent", f"--remove-port={p_fmt}/{proto}"]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0:
            raise SystemExit(res.stderr.strip() or "Erro ao inativar regra Firewalld.")
        subprocess.run(["firewall-cmd", "--reload"], check=False)
    else:
        raise SystemExit("Motor de firewall desconhecido.")

    pausadas = ler_pausadas()
    pausadas.append({
        "id": f"paused_{int(time.time() * 1000)}",
        "motor": motor,
        "acao": acao.upper(),
        "porta": porta,
        "protocolo": proto,
        "origem": origem
    })
    salvar_pausadas(pausadas)
    print(f"Regra {porta}/{proto} inativada temporariamente.")

elif acao_regra == "ativar":
    pausadas = ler_pausadas()
    alvo_item = None
    restantes = []
    for item in pausadas:
        if item.get("id") == id_regra and item.get("motor") == motor and alvo_item is None:
            alvo_item = item
        else:
            restantes.append(item)

    if not alvo_item:
        raise SystemExit("Regra inativa não encontrada na lista.")

    aplicar_no_firewall(
        motor,
        alvo_item.get("acao", "ALLOW").lower(),
        alvo_item.get("porta", ""),
        alvo_item.get("protocolo", "tcp").lower(),
        alvo_item.get("origem", "any")
    )
    salvar_pausadas(restantes)
    print(f"Regra {alvo_item.get('porta')} reativada com sucesso.")
else:
    raise SystemExit("Ação inválida (use ativar ou inativar).")
PY
