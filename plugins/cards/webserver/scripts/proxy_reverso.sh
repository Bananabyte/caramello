#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import os
import re
import subprocess

srv = os.environ.get("PARAM_SERVIDOR", "").strip()
dominio = os.environ.get("PARAM_DOMINIO", "").strip()
destino = os.environ.get("PARAM_DESTINO", "").strip()

if not re.match(r"^[a-zA-Z0-9.-]{1,128}$", dominio):
    raise SystemExit("Domínio inválido.")

if not re.match(r"^[a-zA-Z0-9.:-]{1,64}$", destino):
    raise SystemExit("Destino inválido (use formato 127.0.0.1:8080).")

if not destino.startswith(("http://", "https://")):
    destino_url = f"http://{destino}"
else:
    destino_url = destino

if srv == "nginx":
    conf = f'''server {{
    listen 80;
    server_name {dominio};

    location / {{
        proxy_pass {destino_url};
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }}
}}
'''
    if os.path.isdir("/etc/nginx/sites-available"):
        avail = f"/etc/nginx/sites-available/{dominio}.conf"
        enab = f"/etc/nginx/sites-enabled/{dominio}.conf"
        with open(avail, "w", encoding="utf-8") as f:
            f.write(conf)
        if not os.path.exists(enab):
            os.symlink(avail, enab)
    else:
        with open(f"/etc/nginx/conf.d/{dominio}.conf", "w", encoding="utf-8") as f:
            f.write(conf)
    subprocess.run(["nginx", "-t"], check=True)
    subprocess.run(["systemctl", "reload-or-restart", "nginx"], check=True)

elif srv == "apache2":
    subprocess.run(["a2enmod", "proxy", "proxy_http", "proxy_wstunnel"], check=False)
    conf = f'''<VirtualHost *:80>
    ServerName {dominio}
    ProxyPreserveHost On
    ProxyPass / {destino_url}/
    ProxyPassReverse / {destino_url}/
</VirtualHost>
'''
    avail = f"/etc/apache2/sites-available/{dominio}.conf"
    with open(avail, "w", encoding="utf-8") as f:
        f.write(conf)
    subprocess.run(["a2ensite", f"{dominio}.conf"], check=True)
    subprocess.run(["systemctl", "reload-or-restart", "apache2"], check=True)
else:
    raise SystemExit("Proxy reverso automático suportado para Nginx e Apache2.")

print(f"Proxy reverso criado: http://{dominio} -> {destino_url}")
PY
