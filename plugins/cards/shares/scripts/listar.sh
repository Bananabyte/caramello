#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import configparser
import grp
import json
import os
import pwd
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

usuarios_smb_ativos = set()
try:
    res_pdbedit = subprocess.run(["pdbedit", "-L"], capture_output=True, text=True, timeout=5)
    if res_pdbedit.returncode == 0:
        for linha in res_pdbedit.stdout.splitlines():
            if ":" in linha:
                usuarios_smb_ativos.add(linha.split(":", 1)[0].strip())
except Exception:
    pass

usuarios_sistema = []
try:
    for p in pwd.getpwall():
        if 1000 <= p.pw_uid < 65000 and not p.pw_shell.endswith(("nologin", "false")):
            usuarios_sistema.append({
                "nome": p.pw_name,
                "smb_ativo": p.pw_name in usuarios_smb_ativos
            })
    usuarios_sistema.sort(key=lambda x: x["nome"])
except Exception:
    pass

grupos_sistema = []
try:
    for g in grp.getgrall():
        if g.gr_name == "sambashare" or (1000 <= g.gr_gid < 65000):
            grupos_sistema.append(g.gr_name)
    grupos_sistema.sort()
except Exception:
    pass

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
            valid_users_raw = cfg.get(sec, "valid users", fallback="").strip()

            is_rw = (writable in ("yes", "true", "1")) or (ro in ("no", "false", "0"))
            is_guest = guest in ("yes", "true", "1")
            modo = "RW" if is_rw else "RO"
            tipo_acesso = "Público" if is_guest else "Autenticado"

            if is_guest:
                acesso_codigo = "guest_rw" if is_rw else "guest_ro"
            else:
                acesso_codigo = "usuario_rw" if is_rw else "usuario_ro"

            usuarios_lista = []
            grupos_lista = []
            if valid_users_raw:
                tokens = re.split(r"[\s,]+", valid_users_raw)
                for tok in tokens:
                    tok = tok.strip()
                    if not tok:
                        continue
                    if tok.startswith("@"):
                        grupos_lista.append(tok[1:])
                    else:
                        usuarios_lista.append(tok)

            detalhes = []
            if is_guest:
                detalhes.append("Todos (Convidado)")
            else:
                if usuarios_lista:
                    detalhes.append("U: " + ", ".join(usuarios_lista))
                if grupos_lista:
                    detalhes.append("G: @" + ", @".join(grupos_lista))
                if not detalhes:
                    detalhes.append("Qualquer usuário SMB")

            shares.append({
                "protocolo": "samba",
                "nome": sec,
                "caminho": caminho,
                "permissao": f"{tipo_acesso} ({modo})",
                "acesso_codigo": acesso_codigo,
                "usuarios": ", ".join(usuarios_lista),
                "grupos": ", ".join(grupos_lista),
                "detalhe_acesso": " | ".join(detalhes)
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
                        modo_nfs = "rw" if "rw" in opcoes.split(",") else "ro"
                        shares.append({
                            "protocolo": "nfs",
                            "nome": rede,
                            "caminho": caminho,
                            "permissao": f"{modo_nfs.upper()} (NFS)",
                            "modo_nfs": modo_nfs,
                            "detalhe_acesso": opcoes or "padrão"
                        })
    except Exception:
        pass

print(json.dumps({
    "samba_ativo": samba_ativo,
    "nfs_ativo": nfs_ativo,
    "usuarios_sistema": usuarios_sistema,
    "grupos_sistema": grupos_sistema,
    "shares": shares
}))
PY
