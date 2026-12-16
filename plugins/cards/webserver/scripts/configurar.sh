#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import glob
import os
import re
import subprocess

srv = os.environ.get("PARAM_SERVIDOR", "").strip()
porta = os.environ.get("PARAM_PORTA", "80").strip()
root = os.environ.get("PARAM_DOCUMENT_ROOT", "/var/www/html").strip()
dominio = os.environ.get("PARAM_DOMINIO", "_").strip() or "_"
index_files = os.environ.get("PARAM_INDEX", "index.php index.html").strip() or "index.php index.html"

if srv not in ("nginx", "apache2", "openlitespeed", "lighttpd"):
    raise SystemExit("Servidor inválido.")

if not porta.isdigit() or not (1 <= int(porta) <= 65535):
    raise SystemExit("Porta inválida (1-65535).")

if not root.startswith("/") or os.path.normpath(root) in ("/", "/etc", "/var", "/usr", "/bin", "/boot", "/root"):
    raise SystemExit("Document Root inválido ou protegido.")

os.makedirs(root, exist_ok=True)

php_socks = sorted(glob.glob("/run/php/php*-fpm.sock"))
php_sock = php_socks[-1] if php_socks else ""

if srv == "nginx":
    php_bloco = ""
    if php_sock:
        php_bloco = f'''
    location ~ \.php$ {{
        include snippets/fastcgi-php.conf;
        fastcgi_pass unix:{php_sock};
    }}'''
    conf = f'''server {{
    listen {porta} default_server;
    listen [::]:{porta} default_server;
    server_name {dominio};
    root {root};
    index {index_files};

    location / {{
        try_files $uri $uri/ =404;
    }}{php_bloco}
}}
'''
    alvo = "/etc/nginx/sites-available/default"
    if not os.path.isdir("/etc/nginx/sites-available"):
        alvo = "/etc/nginx/conf.d/default.conf"
    with open(alvo, "w", encoding="utf-8") as f:
        f.write(conf)
    subprocess.run(["nginx", "-t"], check=True)
    subprocess.run(["systemctl", "reload-or-restart", "nginx"], check=True)

elif srv == "apache2":
    with open("/etc/apache2/ports.conf", "w", encoding="utf-8") as f:
        f.write(f"Listen {porta}\n")
    srv_line = f"ServerName {dominio}\n" if dominio != "_" else ""
    vhost = f'''<VirtualHost *:{porta}>
    {srv_line}DocumentRoot {root}
    DirectoryIndex {index_files}
    <Directory {root}>
        Options Indexes FollowSymLinks
        AllowOverride All
        Require all granted
    </Directory>
    ErrorLog ${{APACHE_LOG_DIR}}/error.log
    CustomLog ${{APACHE_LOG_DIR}}/access.log combined
</VirtualHost>
'''
    with open("/etc/apache2/sites-available/000-default.conf", "w", encoding="utf-8") as f:
        f.write(vhost)
    subprocess.run(["apache2ctl", "configtest"], check=True)
    subprocess.run(["systemctl", "reload-or-restart", "apache2"], check=True)

elif srv == "lighttpd":
    conf_path = "/etc/lighttpd/lighttpd.conf"
    txt = open(conf_path, "r", encoding="utf-8").read()
    txt = re.sub(r'server\.document-root\s*=\s*"[^"]+"', f'server.document-root = "{root}"', txt)
    if re.search(r"server\.port\s*=", txt):
        txt = re.sub(r"server\.port\s*=\s*\d+", f"server.port = {porta}", txt)
    else:
        txt += f"\nserver.port = {porta}\n"
    with open(conf_path, "w", encoding="utf-8") as f:
        f.write(txt)
    subprocess.run(["systemctl", "reload-or-restart", "lighttpd"], check=True)

elif srv == "openlitespeed":
    conf_ols = "/usr/local/lsws/conf/httpd_config.conf"
    if os.path.isfile(conf_ols):
        txt = open(conf_ols, "r", encoding="utf-8").read()
        txt = re.sub(r"(listener\s+Default\s*\{[^}]*address\s+\*:)\d+", rf"\g<1>{porta}", txt, flags=re.S)
        with open(conf_ols, "w", encoding="utf-8") as f:
            f.write(txt)
    subprocess.run(["systemctl", "reload-or-restart", "lsws"], check=False)

print(f"Configuração salva para {srv} na porta {porta} ({root}).")
PY
