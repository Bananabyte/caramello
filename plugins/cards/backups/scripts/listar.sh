#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import datetime
import json
import os
import shutil
import subprocess

BASE_DIR = "/etc/meu-painel/backups"
os.makedirs(BASE_DIR, exist_ok=True)

def fmt_bytes(num):
    for unit in ("B", "KB", "MB", "GB", "TB"):
        if num < 1024.0:
            return f"{num:.1f} {unit}" if unit != "B" else f"{int(num)} B"
        num /= 1024.0
    return f"{num:.1f} PB"

rclone_bin = shutil.which("rclone")
remotes = []
if rclone_bin:
    r = subprocess.run([rclone_bin, "listremotes"], capture_output=True, text=True)
    if r.returncode == 0:
        for line in r.stdout.splitlines():
            line = line.strip().rstrip(":")
            if line:
                remotes.append(line)

rotinas = []
destinos = {"/var/backups/meu-painel"}

for fn in sorted(os.listdir(BASE_DIR)):
    if fn.endswith(".json"):
        caminho = os.path.join(BASE_DIR, fn)
        try:
            with open(caminho, "r", encoding="utf-8") as f:
                data = json.load(f)
            rotinas.append(data)
            if data.get("destino"):
                destinos.add(data["destino"])
        except Exception:
            pass

arquivos = []
total_bytes = 0
vistos = set()

for d in sorted(destinos):
    if not os.path.isdir(d):
        continue
    for fn in os.listdir(d):
        if fn.endswith(".tar.gz"):
            full = os.path.join(d, fn)
            if full in vistos or not os.path.isfile(full):
                continue
            vistos.add(full)
            st = os.stat(full)
            total_bytes += st.st_size
            dt = datetime.datetime.fromtimestamp(st.st_mtime).strftime("%d/%m/%Y %H:%M")
            arquivos.append({
                "nome": fn,
                "caminho": full,
                "tamanho": fmt_bytes(st.st_size),
                "mtime": st.st_mtime,
                "data": dt
            })

arquivos.sort(key=lambda x: x["mtime"], reverse=True)
for a in arquivos:
    del a["mtime"]

print(json.dumps({
    "rotinas": rotinas,
    "arquivos": arquivos[:50],
    "total_tamanho": fmt_bytes(total_bytes),
    "rclone_instalado": bool(rclone_bin),
    "remotes": remotes
}))
PY
