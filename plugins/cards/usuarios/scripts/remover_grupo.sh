#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import grp
import os
import pwd
import re
import subprocess

grupo = os.environ.get("PARAM_GRUPO", "").strip()

if not re.match(r"^[a-z_][a-z0-9_-]{0,31}$", grupo):
    raise SystemExit("Nome de grupo inválido.")

GRUPOS_PROTEGIDOS = {
    "root", "daemon", "bin", "sys", "adm", "tty", "disk", "lp", "mail", "news",
    "uucp", "man", "proxy", "kmem", "dialout", "fax", "voice", "cdrom", "floppy",
    "tape", "sudo", "audio", "dip", "www-data", "backup", "operator", "list",
    "irc", "src", "shadow", "utmp", "video", "sasl", "plugdev", "staff", "games",
    "users", "nogroup", "systemd-journal", "systemd-network", "systemd-resolve",
    "ssh", "crontab", "messagebus", "netdev", "docker", "wheel"
}

if grupo in GRUPOS_PROTEGIDOS:
    raise SystemExit(f"O grupo '{grupo}' é protegido do sistema e não pode ser excluído.")

try:
    info_g = grp.getgrnam(grupo)
except KeyError:
    raise SystemExit(f"Grupo '{grupo}' não encontrado.")

if info_g.gr_gid < 1000:
    raise SystemExit(f"Grupos de sistema (GID {info_g.gr_gid} < 1000) não podem ser excluídos.")

for p in pwd.getpwall():
    if p.pw_gid == info_g.gr_gid:
        raise SystemExit(f"O grupo '{grupo}' é grupo primário do usuário '{p.pw_name}' e não pode ser removido.")

res = subprocess.run(["groupdel", grupo], capture_output=True, text=True)
if res.returncode != 0:
    raise SystemExit(res.stderr.strip() or f"Erro ao excluir o grupo '{grupo}'.")

print(f"Grupo '{grupo}' excluído com sucesso.")
PY
