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
antiga_porta = os.environ.get("PARAM_ANTIGA_PORTA", "").strip()
antigo_proto = os.environ.get("PARAM_ANTIGO_PROTOCOLO", "").strip().lower()

direcao = os.environ.get("PARAM_DIRECAO", "in").strip().lower()
acao = os.environ.get("PARAM_ACAO", "allow").strip().lower()
proto = os.environ.get("PARAM_PROTOCOLO", "tcp").strip().lower()
porta = os.environ.get("PARAM_PORTA", "").strip()
origem = os.environ.get("PARAM_ORIGEM", "any").strip() or "any"
destino = os.environ.get("PARAM_DESTINO", "any").strip() or "any"
iface = os.environ.get("PARAM_INTERFACE", "").strip()

if direcao not in ("in", "out"):
    raise SystemExit("Direção inválida (use in ou out).")

if acao not in ("allow", "deny", "reject"):
    raise SystemExit("Ação inválida (use allow, deny ou reject).")

if proto not in ("tcp", "udp", "any", "icmp"):
    raise SystemExit("Protocolo inválido.")

if proto != "icmp":
    if not porta or not re.match(r"^[a-zA-Z0-9:_-]{1,32}$", porta):
        raise SystemExit("Porta, intervalo ou serviço inválido.")

if origem != "any" and not re.match(r"^[0-9a-fA-F.:/]{3,45}$", origem):
    raise SystemExit("IP ou sub-rede de origem inválido.")

if destino != "any" and not re.match(r"^[0-9a-fA-F.:/]{3,45}$", destino):
    raise SystemExit("IP ou sub-rede de destino inválido.")

if iface and not re.match(r"^[a-zA-Z0-9_.-]{1,20}$", iface):
    raise SystemExit("Interface de rede inválida.")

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

if inativa:
    pausadas = ler_pausadas()
    atualizado = False
    for item in pausadas:
        if str(item.get("id")) == id_regra and item.get("motor") == motor:
            item["direcao"] = direcao
            item["acao"] = acao.upper()
            item["porta"] = "" if proto == "icmp" else porta
            item["protocolo"] = proto
            item["origem"] = origem
            item["destino"] = destino
            item["interface"] = iface
            atualizado = True
            break
    if not atualizado:
        raise SystemExit("Regra inativa não encontrada para edição.")
    salvar_pausadas(pausadas)
    print("Regra inativa atualizada com sucesso.")
    raise SystemExit(0)

if motor == "ufw":
    if not id_regra.isdigit():
        raise SystemExit("ID numérico da regra UFW inválido.")
    r_del = subprocess.run(["ufw", "--force", "delete", id_regra], capture_output=True, text=True)
    if r_del.returncode != 0:
        raise SystemExit(r_del.stderr.strip() or r_del.stdout.strip() or "Erro ao substituir regra antiga no UFW.")

    cmd = ["ufw", acao, direcao]
    if iface:
        cmd.extend(["on", iface])

    if proto == "icmp":
        cmd.extend(["proto", "icmp", "from", origem, "to", destino])
    else:
        if proto in ("tcp", "udp"):
            cmd.extend(["proto", proto])
        cmd.extend(["from", origem, "to", destino, "port", porta])

    r_add = subprocess.run(cmd, capture_output=True, text=True)
    if r_add.returncode != 0:
        raise SystemExit(r_add.stderr.strip() or r_add.stdout.strip() or "Erro ao aplicar regra editada no UFW.")
    print("Regra UFW atualizada com sucesso.")

elif motor == "firewalld":
    if id_regra.startswith("svc:"):
        svc = id_regra.split(":", 1)[1]
        subprocess.run(["firewall-cmd", "--permanent", f"--remove-service={svc}"], check=False)
    elif antiga_porta:
        p_old = antiga_porta.replace(":", "-")
        pr_old = "tcp" if antigo_proto == "any" else antigo_proto
        subprocess.run(["firewall-cmd", "--permanent", f"--remove-port={p_old}/{pr_old}"], check=False)

    if proto == "icmp":
        cmd_add = ["firewall-cmd", "--permanent", "--add-protocol=icmp"]
    elif not re.match(r"^[0-9:-]+$", porta):
        cmd_add = ["firewall-cmd", "--permanent", f"--add-service={porta}"]
    else:
        p_new = porta.replace(":", "-")
        pr_new = "tcp" if proto == "any" else proto
        cmd_add = ["firewall-cmd", "--permanent", f"--add-port={p_new}/{pr_new}"]

    r_add = subprocess.run(cmd_add, capture_output=True, text=True)
    if r_add.returncode != 0:
        raise SystemExit(r_add.stderr.strip() or "Erro ao aplicar regra editada no Firewalld.")
    subprocess.run(["firewall-cmd", "--reload"], check=False)
    print("Regra Firewalld atualizada com sucesso.")
else:
    raise SystemExit("Motor de firewall desconhecido.")
PY
