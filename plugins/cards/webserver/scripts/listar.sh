#!/usr/bin/env bash
set -euo pipefail
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

python3 - << 'PY'
import glob
import json
import os
import re
import shutil
import subprocess

def is_active(units):
    for u in units:
        try:
            r = subprocess.run(["systemctl", "is-active", u], capture_output=True, text=True, timeout=5)
            if r.stdout.strip() == "active":
                return True
        except Exception:
            pass
    return False

def port_from_ss(proc_names):
    try:
        r = subprocess.run(["ss", "-tlnp"], capture_output=True, text=True, timeout=5)
        for line in r.stdout.splitlines():
            if any(p in line for p in proc_names):
                parts = line.split()
                if len(parts) >= 4:
                    local = parts[3]
                    m = re.search(r":(\d+)$", local)
                    if m and m.group(1) not in ("7080", "443"):
                        return int(m.group(1))
    except Exception:
        pass
    return None

def pkg_installed(pkg_names):
    for pkg in pkg_names:
        try:
            r = subprocess.run(["dpkg-query", "-W", "-f=${Status}", pkg], capture_output=True, text=True, timeout=4)
            if r.returncode == 0 and "install ok installed" in r.stdout:
                return True
        except Exception:
            pass
    return False

def has_bin(names, extra_paths):
    for n in names:
        if shutil.which(n):
            return True
    for p in extra_paths:
        if os.path.isfile(p):
            return True
    return False

php_fpm = ""
for sock in sorted(glob.glob("/run/php/php*-fpm.sock")):
    m = re.search(r"php([\d.]+)-fpm", sock)
    if m:
        php_fpm = f"PHP {m.group(1)}-FPM"
        break

servidores = []

# 1. Nginx
if has_bin(["nginx"], ["/usr/sbin/nginx", "/sbin/nginx"]) and pkg_installed(["nginx", "nginx-core", "nginx-light", "nginx-full", "nginx-extras"]):
    ativo = is_active(["nginx"])
    porta_ss = port_from_ss(["nginx"])
    porta = porta_ss or 80
    root = "/var/www/nginx" if os.path.isdir("/var/www/nginx") else "/var/www/html"
    dominio = "_"
    index_files = "index.php index.html index.htm"
    ssl_ativo = False
    vhosts = glob.glob("/etc/nginx/sites-enabled/*") + glob.glob("/etc/nginx/conf.d/*.conf")
    vhosts = [v for v in vhosts if os.path.isfile(v)]

    for vf in vhosts[:10]:
        try:
            txt = open(vf, "r", encoding="utf-8", errors="ignore").read()
            m_port = re.search(r"listen\s+(?:\[::\]:)?(\d+)", txt)
            if m_port and not porta_ss and m_port.group(1) != "443":
                porta = int(m_port.group(1))
            m_root = re.search(r"root\s+([^;]+);", txt)
            if m_root:
                root = m_root.group(1).strip()
            m_srv = re.search(r"server_name\s+([^;]+);", txt)
            if m_srv:
                dominio = m_srv.group(1).strip().split()[0]
            m_idx = re.search(r"index\s+([^;]+);", txt)
            if m_idx:
                index_files = m_idx.group(1).strip()
            if "ssl_certificate" in txt:
                ssl_ativo = True
        except Exception:
            pass

    servidores.append({
        "id": "nginx",
        "nome": "Nginx",
        "ativo": ativo,
        "porta": porta,
        "document_root": root,
        "dominio_principal": dominio,
        "arquivo_index": index_files,
        "vhosts_total": max(1, len(vhosts)),
        "ssl_ativo": ssl_ativo
    })

# 2. Apache2
if has_bin(["apache2", "apache2ctl"], ["/usr/sbin/apache2", "/usr/sbin/apache2ctl"]) and pkg_installed(["apache2", "apache2-bin"]):
    ativo = is_active(["apache2"])
    porta_ss = port_from_ss(["apache2"])
    porta = porta_ss or 80
    root = "/var/www/apache2" if os.path.isdir("/var/www/apache2") else "/var/www/html"
    dominio = "_"
    index_files = "index.php index.html"
    ssl_ativo = False
    vhosts = [v for v in glob.glob("/etc/apache2/sites-enabled/*.conf") if os.path.isfile(v)]

    if os.path.isfile("/etc/apache2/ports.conf") and not porta_ss:
        txt_p = open("/etc/apache2/ports.conf", "r", encoding="utf-8", errors="ignore").read()
        for m_p in re.finditer(r"^\s*Listen\s+(\d+)", txt_p, flags=re.M):
            if m_p.group(1) != "443":
                porta = int(m_p.group(1))
                break

    for vf in vhosts[:10]:
        try:
            txt = open(vf, "r", encoding="utf-8", errors="ignore").read()
            m_root = re.search(r"DocumentRoot\s+(\S+)", txt)
            if m_root:
                root = m_root.group(1).strip().strip('"')
            m_srv = re.search(r"^\s*ServerName\s+(\S+)", txt, flags=re.M)
            if m_srv:
                dominio = m_srv.group(1).strip()
            m_idx = re.search(r"DirectoryIndex\s+([^\r\n]+)", txt)
            if m_idx:
                index_files = m_idx.group(1).strip()
            if "SSLCertificateFile" in txt:
                ssl_ativo = True
        except Exception:
            pass

    servidores.append({
        "id": "apache2",
        "nome": "Apache2",
        "ativo": ativo,
        "porta": porta,
        "document_root": root,
        "dominio_principal": dominio,
        "arquivo_index": index_files,
        "vhosts_total": max(1, len(vhosts)),
        "ssl_ativo": ssl_ativo
    })

# 3. OpenLiteSpeed
if has_bin(["openlitespeed"], ["/usr/local/lsws/bin/lshttpd", "/usr/local/lsws/bin/lswsctrl"]) and (pkg_installed(["openlitespeed"]) or os.path.isfile("/usr/local/lsws/bin/lswsctrl")):
    ativo = is_active(["lsws", "lshttpd"])
    porta_ss = port_from_ss(["openlitespeed", "lshttpd"])
    porta = porta_ss or 8088
    root = "/usr/local/lsws/Example/html"
    dominio = "*"
    conf_ols = "/usr/local/lsws/conf/httpd_config.conf"
    if os.path.isfile(conf_ols) and not porta_ss:
        txt = open(conf_ols, "r", encoding="utf-8", errors="ignore").read()
        m_p = re.search(r"address\s+(?:\*|\[::\]):(\d+)", txt)
        if m_p and m_p.group(1) != "7080":
            porta = int(m_p.group(1))

    servidores.append({
        "id": "openlitespeed",
        "nome": "OpenLiteSpeed",
        "ativo": ativo,
        "porta": porta,
        "document_root": root,
        "dominio_principal": dominio,
        "arquivo_index": "index.php index.html",
        "vhosts_total": 1,
        "ssl_ativo": False
    })

# 4. Lighttpd
if has_bin(["lighttpd"], ["/usr/sbin/lighttpd", "/sbin/lighttpd"]) and pkg_installed(["lighttpd"]):
    ativo = is_active(["lighttpd"])
    porta_ss = port_from_ss(["lighttpd"])
    porta = porta_ss or 80
    root = "/var/www/lighttpd" if os.path.isdir("/var/www/lighttpd") else "/var/www/html"
    if os.path.isfile("/etc/lighttpd/lighttpd.conf"):
        txt = open("/etc/lighttpd/lighttpd.conf", "r", encoding="utf-8", errors="ignore").read()
        m_r = re.search(r'server\.document-root\s*=\s*"([^"]+)"', txt)
        if m_r:
            root = m_r.group(1)
        m_p = re.search(r"server\.port\s*=\s*(\d+)", txt)
        if m_p and not porta_ss:
            porta = int(m_p.group(1))

    servidores.append({
        "id": "lighttpd",
        "nome": "Lighttpd",
        "ativo": ativo,
        "porta": porta,
        "document_root": root,
        "dominio_principal": "_",
        "arquivo_index": "index.php index.html",
        "vhosts_total": 1,
        "ssl_ativo": False
    })

print(json.dumps({
    "php_fpm": php_fpm,
    "servidores": servidores
}))
PY
