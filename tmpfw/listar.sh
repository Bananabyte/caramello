#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import json
import os
import re
import shutil
import subprocess

os.environ["PATH"] = "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:" + os.environ.get("PATH", "")

PAUSADAS_FILE = "/etc/meu-painel-fw-pausadas.json"

def run(cmd):
    try:
        return subprocess.run(cmd, capture_output=True, text=True, timeout=8)
    except Exception:
        return None

def listar_interfaces():
    ifaces = []
    res = run(["ip", "-o", "link", "show"])
    if res and res.returncode == 0:
        for linha in res.stdout.splitlines():
            m = re.match(r"^\d+:\s+([^:@]+)", linha.strip())
            if m:
                nome = m.group(1).strip()
                if nome != "lo" and nome not in ifaces:
                    ifaces.append(nome)
    return ifaces

def limpar_ip(val):
    t = str(val or "").strip()
    t = re.sub(r"\((out|in|fwd)\)", "", t, flags=re.IGNORECASE).strip()
    t = re.sub(r"^(out|in|fwd)\s+", "", t, flags=re.IGNORECASE).strip()
    if not t or t.lower() == "anywhere":
        return "any"
    return t

def normalizar_pausada(item):
    orig_raw = str(item.get("origem", "any")).strip()
    direcao = str(item.get("direcao", "in")).strip().lower()
    if "(out)" in orig_raw.lower() or orig_raw.lower().startswith("out "):
        direcao = "out"
    orig = limpar_ip(orig_raw)
    dest = limpar_ip(item.get("destino", "any"))
    return {
        "id": str(item.get("id", "")),
        "motor": str(item.get("motor", "ufw")).lower(),
        "direcao": direcao if direcao in ("in", "out") else "in",
        "acao": str(item.get("acao", "ALLOW")).upper(),
        "porta": str(item.get("porta", "")),
        "protocolo": str(item.get("protocolo", "tcp")).lower(),
        "origem": orig,
        "destino": dest,
        "interface": str(item.get("interface", "")),
        "inativa": True
    }

def ler_pausadas():
    if not os.path.exists(PAUSADAS_FILE):
        return []
    try:
        with open(PAUSADAS_FILE, "r", encoding="utf-8") as f:
            dados = json.load(f)
            return [normalizar_pausada(x) for x in dados if isinstance(x, dict)]
    except Exception:
        return []

def parse_ufw_lado(texto):
    t = re.sub(r"\((out|in|fwd)\)", "", texto.strip(), flags=re.IGNORECASE).strip()
    iface = ""
    m_on = re.search(r"\bon\s+([a-zA-Z0-9_.-]+)$", t)
    if m_on:
        iface = m_on.group(1)
        t = t[:m_on.start()].strip()

    if not t or t.lower() == "anywhere":
        return "any", "", "any", iface

    partes = t.split()
    ip_part = limpar_ip(partes[0])

    porta = ""
    proto = "any"
    if len(partes) > 1:
        p_spec = partes[1]
        if "/" in p_spec:
            porta, proto = p_spec.split("/", 1)
        else:
            porta = p_spec
    return ip_part, porta, proto.lower(), iface

tem_ufw = (shutil.which("ufw") is not None) or os.path.exists("/usr/sbin/ufw")
motor = "ufw" if tem_ufw else "firewalld"
ativo = False
politica = "N/A"
regras = []

if motor == "ufw":
    res = run(["ufw", "status", "verbose"])
    saida = res.stdout if res else ""
    if "Status: active" in saida:
        ativo = True
    for linha in saida.splitlines():
        if linha.startswith("Default:"):
            politica = linha.split(":", 1)[1].strip()
            break

    res_num = run(["ufw", "status", "numbered"])
    if res_num and res_num.stdout:
        for linha in res_num.stdout.splitlines():
            m = re.match(
                r"^\[\s*(\d+)\]\s+(.+?)\s+(ALLOW|DENY|REJECT|LIMIT)(?:\s+(IN|OUT|FWD))?\s+(.+)$",
                linha.strip()
            )
            if not m:
                continue

            idx = m.group(1)
            col_to = m.group(2).strip()
            acao_raw = m.group(3).upper()
            dir_raw = (m.group(4) or "IN").lower()
            col_from = m.group(5).strip()

            if "(v6)" in col_to or "(v6)" in col_from:
                continue

            if "(out)" in col_from.lower() or "(out)" in col_to.lower():
                dir_raw = "out"

            dest_ip, dest_porta, dest_proto, dest_iface = parse_ufw_lado(col_to)
            orig_ip, orig_porta, orig_proto, orig_iface = parse_ufw_lado(col_from)

            porta = dest_porta or orig_porta or ""
            proto = dest_proto if dest_porta else (orig_proto if orig_porta else "any")
            if dest_proto == "icmp" or orig_proto == "icmp" or "icmp" in col_to.lower() or "icmp" in col_from.lower():
                proto = "icmp"
                porta = ""

            iface = dest_iface or orig_iface
            direcao = "out" if dir_raw == "out" else "in"

            regras.append({
                "id": idx,
                "direcao": direcao,
                "acao": acao_raw,
                "porta": porta,
                "protocolo": proto,
                "origem": orig_ip,
                "destino": dest_ip,
                "interface": iface,
                "inativa": False
            })
else:
    res_state = run(["firewall-cmd", "--state"])
    if res_state and res_state.returncode == 0 and "running" in res_state.stdout:
        ativo = True

    res_zone = run(["firewall-cmd", "--get-default-zone"])
    zona = res_zone.stdout.strip() if (res_zone and res_zone.returncode == 0) else "public"
    politica = f"Zona: {zona}"

    if ativo:
        res_ports = run(["firewall-cmd", f"--zone={zona}", "--list-ports"])
        if res_ports and res_ports.stdout.strip():
            for p in res_ports.stdout.strip().split():
                if "/" in p:
                    porta, proto = p.split("/", 1)
                else:
                    porta, proto = p, "tcp"
                regras.append({
                    "id": p,
                    "direcao": "in",
                    "acao": "ALLOW",
                    "porta": porta,
                    "protocolo": proto,
                    "origem": "any",
                    "destino": "any",
                    "interface": "",
                    "inativa": False
                })

        res_svcs = run(["firewall-cmd", f"--zone={zona}", "--list-services"])
        if res_svcs and res_svcs.stdout.strip():
            for s in res_svcs.stdout.strip().split():
                regras.append({
                    "id": f"svc:{s}",
                    "direcao": "in",
                    "acao": "ALLOW",
                    "porta": s,
                    "protocolo": "svc",
                    "origem": "any",
                    "destino": "any",
                    "interface": "",
                    "inativa": False
                })

for p in ler_pausadas():
    if p.get("motor") == motor:
        regras.append(p)

print(json.dumps({
    "motor": motor,
    "ativo": ativo,
    "politica": politica,
    "interfaces": listar_interfaces(),
    "regras": regras
}))
PY
