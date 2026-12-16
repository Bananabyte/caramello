#!/usr/bin/env bash
set -euo pipefail

SRV="${PARAM_SERVIDOR:-}"
DOMINIO="${PARAM_DOMINIO:-localhost}"

if [[ ! "$DOMINIO" =~ ^[a-zA-Z0-9.-]{1,128}$ ]]; then
  echo "Domínio ou IP inválido." >&2
  exit 1
fi

SSL_DIR="/etc/ssl/meu-painel"
mkdir -p "$SSL_DIR"
CERT="$SSL_DIR/${DOMINIO}.crt"
KEY="$SSL_DIR/${DOMINIO}.key"

openssl req -x509 -nodes -days 365 -newkey rsa:2048   -keyout "$KEY" -out "$CERT"   -subj "/CN=${DOMINIO}" >/dev/null 2>&1

if [[ "$SRV" == "nginx" ]]; then
  CONF="/etc/nginx/conf.d/ssl-${DOMINIO}.conf"
  cat > "$CONF" << EOF
server {
    listen 443 ssl;
    server_name ${DOMINIO};
    ssl_certificate ${CERT};
    ssl_certificate_key ${KEY};
    root /var/www/nginx;
    index index.php index.html;
    location / {
        try_files \$uri \$uri/ =404;
    }
}
EOF
  nginx -t
  systemctl reload-or-restart nginx
elif [[ "$SRV" == "apache2" ]]; then
  a2enmod ssl >/dev/null 2>&1 || true
  CONF="/etc/apache2/sites-available/ssl-${DOMINIO}.conf"
  cat > "$CONF" << EOF
<VirtualHost *:443>
    ServerName ${DOMINIO}
    DocumentRoot /var/www/apache2
    SSLEngine on
    SSLCertificateFile ${CERT}
    SSLCertificateKeyFile ${KEY}
</VirtualHost>
EOF
  a2ensite "ssl-${DOMINIO}.conf" >/dev/null
  systemctl reload-or-restart apache2
else
  echo "Certificado gerado em $CERT (configure manualmente no painel do $SRV)."
  exit 0
fi

echo "HTTPS autoassinado ativado na porta 443 para ${DOMINIO}."
