#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import ipaddress
import json
import os
import re
import socket
import subprocess

iface_param = os.environ.get("PARAM_INTERFACE", "auto").strip()
if iface_param and not re.match(r"^[a-zA-Z0-9._-]{1,32}$", iface_param):
    iface_param = "auto"

def run_cmd(args, timeout=15):
    try:
        res = subprocess.run(args, capture_output=True, text=True, timeout=timeout)
        return res.returncode, res.stdout.strip(), res.stderr.strip()
    except Exception as e:
        return 1, "", str(e)

# Descobrir interfaces IPv4 ativas (excluindo loopback e interfaces virtuais de container)
rc_ip, out_ip, _ = run_cmd(["ip", "-4", "-j", "addr", "show"])
interfaces_info = {}
ips_locais = {}

if rc_ip == 0 and out_ip:
    try:
        dados_ip = json.loads(out_ip)
        for item in dados_ip:
            nome = item.get("ifname", "")
            if not nome or nome == "lo" or nome.startswith(("veth", "docker", "virbr")):
                continue
            for addr in item.get("addr_info", []):
                if addr.get("family") == "inet":
                    ip_local = addr.get("local")
                    prefixo = addr.get("prefixlen")
                    if ip_local and prefixo is not None:
                        rede = ipaddress.IPv4Interface(f"{ip_local}/{prefixo}").network
                        interfaces_info[nome] = str(rede)
                        ips_locais[nome] = ip_local
                        break
    except Exception:
        pass

# Interface padrão via rota default
iface_default = ""
rc_rt, out_rt, _ = run_cmd(["ip", "-4", "route", "show", "default"])
if rc_rt == 0 and out_rt:
    partes = out_rt.split()
    if "dev" in partes:
        idx = partes.index("dev")
        if idx + 1 < len(partes):
            iface_default = partes[idx + 1]

lista_ifaces = sorted(interfaces_info.keys())
iface_usada = ""

if iface_param != "auto" and iface_param in interfaces_info:
    iface_usada = iface_param
elif iface_default in interfaces_info:
    iface_usada = iface_default
elif lista_ifaces:
    iface_usada = lista_ifaces[0]

subrede = interfaces_info.get(iface_usada, "N/A")
hosts = []

if iface_usada:
    rc_scan, out_scan, err_scan = run_cmd(
        ["arp-scan", "--interface=" + iface_usada, "--localnet", "--plain", "--ignoredups"],
        timeout=25
    )
    if rc_scan != 0 and not out_scan:
        raise SystemExit(err_scan or f"Erro ao executar arp-scan na interface {iface_usada}")

    vistos = set()

    # Incluir a própria máquina na listagem como online
    ip_proprio = ips_locais.get(iface_usada, "")
    if ip_proprio:
        mac_proprio = "N/A"
        try:
            with open(f"/sys/class/net/{iface_usada}/address", "r", encoding="utf-8") as f:
                mac_proprio = f.read().strip().upper()
        except Exception:
            pass
        vistos.add(ip_proprio)
        hosts.append({
            "ip": ip_proprio,
            "hostname": socket.gethostname(),
            "mac": mac_proprio,
            "fabricante": "Servidor Local",
            "online": True,
            "local": True
        })

    for linha in out_scan.splitlines():
        partes = linha.strip().split("	")
        if len(partes) < 2:
            continue
        ip_host = partes[0].strip()
        mac_host = partes[1].strip().upper()
        fabricante = partes[2].strip() if len(partes) >= 3 and partes[2].strip() else "Desconhecido"

        if not re.match(r"^\d{1,3}(\.\d{1,3}){3}$", ip_host):
            continue
        if ip_host in vistos:
            continue
        vistos.add(ip_host)

        hostname = "Desconhecido"
        try:
            socket.setdefaulttimeout(0.4)
            nome_res, _, _ = socket.gethostbyaddr(ip_host)
            if nome_res:
                hostname = nome_res
        except Exception:
            pass

        hosts.append({
            "ip": ip_host,
            "hostname": hostname,
            "mac": mac_host,
            "fabricante": fabricante,
            "online": True,
            "local": False
        })

    hosts.sort(key=lambda h: tuple(int(octeto) for octeto in h["ip"].split(".")))

print(json.dumps({
    "interface_usada": iface_usada,
    "subrede": subrede,
    "interfaces": lista_ifaces,
    "hosts": hosts
}))
PY
