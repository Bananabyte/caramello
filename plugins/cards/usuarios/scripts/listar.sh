#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import grp
import json
import pwd
import subprocess

usuarios = []
grupos_usuarios = set()

for p in pwd.getpwall():
    if p.pw_uid < 1000 or p.pw_name == "nobody":
        continue

    nome = p.pw_name
    try:
        grupo_primario = grp.getgrgid(p.pw_gid).gr_name
    except KeyError:
        grupo_primario = str(p.pw_gid)

    grupos_usuarios.add(grupo_primario)
    grupos_secundarios = []
    for g in grp.getgrall():
        if nome in g.gr_mem and g.gr_name != grupo_primario:
            grupos_secundarios.append(g.gr_name)

    todos_grupos = [grupo_primario] + sorted(grupos_secundarios)
    eh_sudo = ("sudo" in todos_grupos) or ("wheel" in todos_grupos)

    bloqueado = False
    try:
        res = subprocess.run(["passwd", "-S", nome], capture_output=True, text=True, timeout=3)
        if res.returncode == 0 and res.stdout.strip():
            partes = res.stdout.strip().split()
            if len(partes) >= 2 and partes[1] in ("L", "LK"):
                bloqueado = True
    except Exception:
        pass

    usuarios.append({
        "usuario": nome,
        "uid": p.pw_uid,
        "grupo_primario": grupo_primario,
        "grupos_secundarios": sorted(grupos_secundarios),
        "grupos": todos_grupos,
        "shell": p.pw_shell or "/bin/bash",
        "sudo": eh_sudo,
        "bloqueado": bloqueado
    })

usuarios.sort(key=lambda x: x["uid"])

GRUPOS_SISTEMA_RELEVANTES = {
    "sudo", "wheel", "docker", "www-data", "adm", "staff", "users",
    "plugdev", "netdev", "video", "audio", "render", "libvirt", "kvm", "sambashare"
}

GRUPOS_PROTEGIDOS = {
    "root", "daemon", "bin", "sys", "adm", "tty", "disk", "lp", "mail", "news",
    "uucp", "man", "proxy", "kmem", "dialout", "fax", "voice", "cdrom", "floppy",
    "tape", "sudo", "audio", "dip", "www-data", "backup", "operator", "list",
    "irc", "src", "shadow", "utmp", "video", "sasl", "plugdev", "staff", "games",
    "users", "nogroup", "systemd-journal", "systemd-network", "systemd-resolve",
    "ssh", "crontab", "messagebus", "netdev", "docker", "wheel"
} | grupos_usuarios

grupos = []
for g in grp.getgrall():
    if g.gr_name == "nogroup":
        continue
    if g.gr_gid >= 1000 or g.gr_name in GRUPOS_SISTEMA_RELEVANTES:
        grupos.append({
            "nome": g.gr_name,
            "gid": g.gr_gid,
            "membros": sorted(list(g.gr_mem)),
            "protegido": g.gr_name in GRUPOS_PROTEGIDOS
        })

grupos.sort(key=lambda x: (0 if x["gid"] >= 1000 else 1, x["nome"]))

print(json.dumps({
    "usuarios": usuarios,
    "grupos": grupos
}))
PY
