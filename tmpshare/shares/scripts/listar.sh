#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import configparser
import json
import os
import re
import subprocess

def is_service_active(names):
    for name in names:
        try:
            res = subprocess.run(
                ["systemctl", "is-active", name],
                capture_output=True, text=True, timeout=5
            )
            if res.stdout.strip() == "active":
                return True
        except Exception:
            pass
    return False

samba_ativo = is_service_active(["smbd", "samba"])
nfs_ativo = is_service_active(["nfs-kernel-server", "nfs-server"])

shares = []

# 1. Ler compartilhamentos Samba (/etc/samba/smb.conf)
smb_conf = "/etc/samba/smb.conf"
if os.path.isfile(smb_conf):
    cfg = configparser.ConfigParser(interpolation=None, strict=False)
    try:
        cfg.read(smb_conf, encoding="utf-8")
        ignorar = {"global", "homes", "printers", "print$"}
        for sec in cfg.sections():
            if sec.lower() in ignorar:
                continue
            caminho = cfg.get(sec, "path", fallback="").strip()
            if not caminho:
                continue
            ro = cfg.get(sec, "read only", fallback="yes").strip().lower()
            writable = cfg.get(sec, "writable", fallback="no").strip().lower()
            guest = cfg.get(sec, "guest ok", fallback="no").strip().lower()

            is_rw = (writable in ("yes", "true", "1")) or (ro in ("no", "false", "0"))
            modo = "RW" if is_rw else "RO"
            tipo_acesso = "Público" if guest in ("yes", "true", "1") else "Autenticado"

            shares.append({
                "protocolo": "samba",
                "nome": sec,
                "caminho": caminho,
                "permissao": f"{tipo_acesso} ({modo})"
            })
    except Exception:
        pass

# 2. Ler exportações NFS (/etc/exports)
exports_file = "/etc/exports"
if os.path.isfile(exports_file):
    try:
        with open(exports_file, "r", encoding="utf-8") as f:
            for linha in f:
                linha = linha.strip()
                if not linha or linha.startswith("#"):
                    continue
                partes = linha.split()
                if len(partes) >= 2:
                    caminho = partes[0]
                    for alvo in partes[1:]:
                        m = re.match(r"^([^()]+)\(([^)]*)\)$", alvo)
                        if m:
                            rede = m.group(1)
                            opcoes = m.group(2)
                        else:
                            rede = alvo
                            opcoes = ""
                        modo = "RW" if "rw" in opcoes.split(",") else "RO"
                        shares.append({
                            "protocolo": "nfs",
                            "nome": rede,
                            "caminho": caminho,
                            "permissao": f"{modo} ({opcoes or 'padrão'})"
                        })
    except Exception:
        pass

print(json.dumps({
    "samba_ativo": samba_ativo,
    "nfs_ativo": nfs_ativo,
    "shares": shares
}))
PY
