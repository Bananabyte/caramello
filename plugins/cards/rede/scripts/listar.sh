#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import json
import os
import socket
import subprocess

def run_cmd(args):
    try:
        res = subprocess.run(args, capture_output=True, text=True, timeout=10)
        return res.stdout.strip() if res.returncode == 0 else ""
    except Exception:
        return ""

host_acesso = os.environ.get("PARAM_HOST_ACESSO", "").strip()
hostname = socket.gethostname()
gateway_padrao = "N/A"
iface_rota_padrao = ""

rota = run_cmd(["ip", "-4", "route", "show", "default"])
if rota:
    partes = rota.split()
    if "via" in partes:
        idx = partes.index("via")
        if idx + 1 < len(partes):
            gateway_padrao = partes[idx + 1]
    if "dev" in partes:
        idx = partes.index("dev")
        if idx + 1 < len(partes):
            iface_rota_padrao = partes[idx + 1]

# Coletar interfaces ativas no kernel (operstate UP ou com IPv4 atribuído)
kernel_up = set()
kernel_ips = {}
ip_addr_out = run_cmd(["ip", "-o", "-4", "addr", "show"])
for linha in ip_addr_out.splitlines():
    partes = linha.split()
    if len(partes) >= 4:
        dev_name = partes[1]
        cidr = partes[3]
        if dev_name != "lo":
            kernel_ips[dev_name] = cidr
            kernel_up.add(dev_name)

ip_link_out = run_cmd(["ip", "-o", "link", "show", "up"])
for linha in ip_link_out.splitlines():
    partes = linha.split(":")
    if len(partes) >= 2:
        dev_name = partes[1].strip().split("@")[0]
        if dev_name != "lo":
            kernel_up.add(dev_name)

# Identificar interface pela qual o usuário está acessando o painel agora
iface_acesso_ip = ""
if host_acesso:
    rota_acesso = run_cmd(["ip", "-4", "route", "get", host_acesso])
    partes_acesso = rota_acesso.split()
    if "dev" in partes_acesso:
        idx = partes_acesso.index("dev")
        if idx + 1 < len(partes_acesso):
            iface_acesso_ip = partes_acesso[idx + 1]

# Mapear redes Wi-Fi ativas (SSID e sinal)
wifi_info = {}
saida_wifi = run_cmd(["nmcli", "-t", "-f", "IN-USE,SSID,SIGNAL,DEVICE", "device", "wifi", "list", "--rescan", "no"])
for linha in saida_wifi.splitlines():
    partes = linha.split(":")
    if len(partes) >= 4 and partes[0].strip() == "*":
        dev_w = partes[-1].strip()
        sinal_w = partes[-2].strip()
        ssid_w = ":".join(partes[1:-2]).strip()
        wifi_info[dev_w] = {"ssid": ssid_w, "sinal": sinal_w}

interfaces = []
saida_dev = run_cmd(["nmcli", "-t", "-f", "DEVICE,TYPE,STATE,CONNECTION", "device"])

for linha in saida_dev.splitlines():
    if not linha.strip():
        continue
    partes = linha.split(":")
    if len(partes) < 4:
        continue
    dev, tipo, estado, conexao = partes[0], partes[1], partes[2], ":".join(partes[3:])
    if dev == "lo" or tipo == "loopback":
        continue

    estado_limpo = estado.strip().lower()
    # Considera conectada se o NetworkManager reporta connected/connecting OU se está UP com IP no kernel (ex: /etc/network/interfaces)
    conectado = estado_limpo.startswith("connected") or (dev in kernel_up and dev in kernel_ips)

    ip_cidr = "Sem IP"
    gateway = "N/A"
    metodo = "auto"
    dns = []

    if conexao and conexao != "--":
        detalhes = run_cmd([
            "nmcli", "-t", "-f",
            "ipv4.method,IP4.ADDRESS,IP4.GATEWAY,IP4.DNS",
            "connection", "show", conexao
        ])
        for d in detalhes.splitlines():
            if d.startswith("ipv4.method:"):
                metodo = d.split(":", 1)[1].strip() or "auto"
            elif d.startswith("IP4.ADDRESS[") and ip_cidr == "Sem IP":
                ip_cidr = d.split(":", 1)[1].strip() or "Sem IP"
            elif d.startswith("IP4.GATEWAY:"):
                val_gw = d.split(":", 1)[1].strip()
                if val_gw:
                    gateway = val_gw
            elif d.startswith("IP4.DNS["):
                val_dns = d.split(":", 1)[1].strip()
                if val_dns:
                    dns.append(val_dns)

    if ip_cidr == "Sem IP":
        ip_dev = run_cmd(["nmcli", "-t", "-f", "IP4.ADDRESS", "device", "show", dev])
        for d in ip_dev.splitlines():
            if d.startswith("IP4.ADDRESS["):
                ip_cidr = d.split(":", 1)[1].strip() or "Sem IP"
                break

    if ip_cidr == "Sem IP" and dev in kernel_ips:
        ip_cidr = kernel_ips[dev]

    if gateway == "N/A" and dev == iface_rota_padrao and gateway_padrao != "N/A":
        gateway = gateway_padrao

    ip_sem_mascara = ip_cidr.split("/")[0] if "/" in ip_cidr else ip_cidr
    eh_painel = False
    if iface_acesso_ip and dev == iface_acesso_ip:
        eh_painel = True
    elif host_acesso and ip_sem_mascara == host_acesso:
        eh_painel = True
    elif not iface_acesso_ip and dev == iface_rota_padrao:
        eh_painel = True

    w = wifi_info.get(dev, {})

    interfaces.append({
        "nome": dev,
        "tipo": tipo,
        "estado": estado,
        "conectado": conectado,
        "interface_painel": eh_painel,
        "conexao": "" if conexao == "--" else conexao,
        "metodo": metodo,
        "ip_cidr": ip_cidr,
        "gateway": gateway,
        "dns": dns,
        "wifi_ssid": w.get("ssid", ""),
        "wifi_sinal": w.get("sinal", "")
    })

print(json.dumps({
    "hostname": hostname,
    "gateway_padrao": gateway_padrao,
    "interfaces": interfaces
}))
PY
