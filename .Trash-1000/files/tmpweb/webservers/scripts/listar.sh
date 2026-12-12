#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import json
import os
import re
import shutil
import subprocess

def run(cmd):
    try:
        return subprocess.run(cmd, capture_output=True, text=True, timeout=5)
    except Exception:
        return None

def obter_portas_processo(nomes_proc):
    res = run(["ss", "-tulpn"])
    if not res or res.returncode != 0:
        return []
    portas = set()
    for linha in res.stdout.splitlines():
        if any(p in linha for p in nomes_proc):
            m = re.search(r":(\d+)\s", linha)
            if m:
                portas.add(m.group(1))
    return sorted(portas, key=lambda x: int(x))

# 1. Nginx
nginx_bin = shutil.which("nginx")
nginx_inst = nginx_bin is not None
nginx_ativo = False
nginx_versao = ""
nginx_portas = ""
if nginx_inst:
    r_act = run(["systemctl", "is-active", "--quiet", "nginx"])
    nginx_ativo = (r_act is not None and r_act.returncode == 0)
    r_ver = run(["nginx", "-v"])
    if r_ver:
        txt = (r_ver.stderr or r_ver.stdout or "").strip()
        if "/" in txt:
            nginx_versao = "v" + txt.split("/", 1)[1].split()[0]
    if nginx_ativo:
        pts = obter_portas_processo(["nginx"])
        if pts:
            nginx_portas = ":" + ", :".join(pts)

# 2. Apache2
apache_bin = shutil.which("apache2") or shutil.which("apachectl")
apache_inst = apache_bin is not None
apache_ativo = False
apache_versao = ""
apache_portas = ""
if apache_inst:
    r_act = run(["systemctl", "is-active", "--quiet", "apache2"])
    apache_ativo = (r_act is not None and r_act.returncode == 0)
    r_ver = run(["apache2", "-v"])
    if r_ver and r_ver.stdout:
        m = re.search(r"Apache/([0-9.]+)", r_ver.stdout)
        if m:
            apache_versao = "v" + m.group(1)
    if apache_ativo:
        pts = obter_portas_processo(["apache2"])
        if pts:
            apache_portas = ":" + ", :".join(pts)

# 3. OpenLiteSpeed
ols_ctrl = "/usr/local/lsws/bin/lswsctrl"
ols_bin = "/usr/local/lsws/bin/openlitespeed"
ols_inst = os.path.exists(ols_ctrl) or os.path.exists(ols_bin)
ols_ativo = False
ols_versao = ""
ols_portas = ""
if ols_inst:
    r_act = run(["systemctl", "is-active", "--quiet", "lsws"])
    if r_act and r_act.returncode == 0:
        ols_ativo = True
    elif os.path.exists(ols_ctrl):
        r_st = run([ols_ctrl, "status"])
        if r_st and r_st.returncode == 0 and "running" in (r_st.stdout or "").lower():
            ols_ativo = True

    if os.path.exists(ols_bin):
        r_ver = run([ols_bin, "-v"])
        if r_ver and r_ver.stdout:
            m = re.search(r"OpenLiteSpeed/([0-9.]+)", r_ver.stdout)
            if m:
                ols_versao = "v" + m.group(1)

    if ols_ativo:
        pts = obter_portas_processo(["openlitespeed", "litespeed", "lshttpd"])
        if pts:
            ols_portas = ":" + ", :".join(pts)

servidores = [
    {
        "id": "nginx",
        "nome": "Nginx",
        "instalado": nginx_inst,
        "ativo": nginx_ativo,
        "versao": nginx_versao,
        "portas": nginx_portas or nginx_versao
    },
    {
        "id": "apache2",
        "nome": "Apache2",
        "instalado": apache_inst,
        "ativo": apache_ativo,
        "versao": apache_versao,
        "portas": apache_portas or apache_versao
    },
    {
        "id": "openlitespeed",
        "nome": "OpenLiteSpeed",
        "instalado": ols_inst,
        "ativo": ols_ativo,
        "versao": ols_versao,
        "portas": ols_portas or ols_versao
    }
]

print(json.dumps(servidores))
PY
