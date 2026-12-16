#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import os
import re
import subprocess

os.environ["PATH"] = "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:" + os.environ.get("PATH", "")

motor = os.environ.get("PARAM_MOTOR", "ufw").strip().lower()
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

if motor == "ufw":
    cmd = ["ufw", acao]
    if direcao == "out":
        cmd.append("out")
    else:
        cmd.append("in")

    if iface:
        cmd.extend(["on", iface])

    if proto == "icmp":
        cmd.extend(["proto", "icmp", "from", origem, "to", destino])
    else:
        if proto in ("tcp", "udp"):
            cmd.extend(["proto", proto])
        cmd.extend(["from", origem, "to", destino, "port", porta])

    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise SystemExit(res.stderr.strip() or res.stdout.strip() or "Erro ao adicionar regra no UFW.")
    print(f"Regra UFW ({acao.upper()} {direcao.upper()}) adicionada com sucesso.")

elif motor == "firewalld":
    if proto == "icmp":
        cmd = ["firewall-cmd", "--permanent", "--add-protocol=icmp"]
    elif not re.match(r"^[0-9:-]+$", porta):
        cmd = ["firewall-cmd", "--permanent", f"--add-service={porta}"]
    else:
        porta_fmt = porta.replace(":", "-")
        proto_use = "tcp" if proto == "any" else proto
        cmd = ["firewall-cmd", "--permanent", f"--add-port={porta_fmt}/{proto_use}"]

    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise SystemExit(res.stderr.strip() or "Erro ao adicionar regra no Firewalld.")
    subprocess.run(["firewall-cmd", "--reload"], check=False)
    print("Regra Firewalld adicionada com sucesso.")
else:
    raise SystemExit("Motor de firewall desconhecido.")
PY
