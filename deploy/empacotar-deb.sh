#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Empacotador Oficial .deb — Meu Painel v1.0.0 (Debian 13 / Trixie amd64)
# Inclui o nucleo Go + 4 plugins essenciais (rede, usuarios, discos, firewall)
# ==============================================================================

VERSAO="1.0.0"
ARQ="amd64"
PACOTE="meu-painel_${VERSAO}_${ARQ}"
DIR_BUILD="dist/${PACOTE}"
PLUGINS_BASE=("rede" "usuarios" "discos" "firewall")

echo "==> Limpando build anterior..."
rm -rf dist/meu-painel_*
mkdir -p "${DIR_BUILD}/DEBIAN"
mkdir -p "${DIR_BUILD}/opt/meu-painel/plugins/cards"
mkdir -p "${DIR_BUILD}/etc/systemd/system"
mkdir -p "${DIR_BUILD}/etc/meu-painel"
mkdir -p "${DIR_BUILD}/var/lib/meu-painel"

echo "==> Compilando binario Go estatico (CGO_ENABLED=0)..."
CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -ldflags="-s -w" -o "${DIR_BUILD}/opt/meu-painel/meu-painel" .
chmod 0755 "${DIR_BUILD}/opt/meu-painel/meu-painel"

echo "==> Copiando unit systemd..."
cp deploy/meu-painel.service "${DIR_BUILD}/etc/systemd/system/meu-painel.service"
chmod 0644 "${DIR_BUILD}/etc/systemd/system/meu-painel.service"

echo "==> Empacotando plugins essenciais (${PLUGINS_BASE[*]})..."
for p in "${PLUGINS_BASE[@]}"; do
  if [ -d "plugins/cards/${p}" ]; then
    cp -r "plugins/cards/${p}" "${DIR_BUILD}/opt/meu-painel/plugins/cards/"
    find "${DIR_BUILD}/opt/meu-painel/plugins/cards/${p}" -type d -exec chmod 0750 {} +
    find "${DIR_BUILD}/opt/meu-painel/plugins/cards/${p}" -type f -exec chmod 0640 {} +
    if [ -d "${DIR_BUILD}/opt/meu-painel/plugins/cards/${p}/scripts" ]; then
      chmod 0750 "${DIR_BUILD}/opt/meu-painel/plugins/cards/${p}/scripts/"*.sh 2>/dev/null || true
    fi
  else
    echo "AVISO: plugin '${p}' nao encontrado em plugins/cards/"
  fi
done

# Arquivo DEBIAN/control
cat << EOF > "${DIR_BUILD}/DEBIAN/control"
Package: meu-painel
Version: ${VERSAO}
Section: admin
Priority: optional
Architecture: ${ARQ}
Depends: libc6, openssl, python3, systemd, iproute2, util-linux
Recommends: network-manager, ufw, curl
Maintainer: BananaByte <contato@bananabyte.com.br>
Description: Painel de administracao modular e seguro para servidores Linux
 Painel web leve desenvolvido em Go e JavaScript Vanilla (ES Modules) para
 administracao de servidores Debian, com cofre criptografico AES-256-GCM,
 auditoria de acoes, terminal integrado e sistema de plugins modulares.
EOF

# Script postinst (executado apos instalar/atualizar o .deb)
cat << 'EOF' > "${DIR_BUILD}/DEBIAN/postinst"
#!/usr/bin/env bash
set -e

mkdir -p /etc/meu-painel /var/lib/meu-painel /opt/meu-painel/plugins/cards
chown -R root:root /opt/meu-painel /etc/meu-painel /var/lib/meu-painel
chmod 0750 /opt/meu-painel /etc/meu-painel
chmod 0700 /var/lib/meu-painel

# Garantir permissoes estritas nos scripts dos plugins
find /opt/meu-painel/plugins/cards -type d -exec chmod 0750 {} +
find /opt/meu-painel/plugins/cards -type f -exec chmod 0640 {} +
find /opt/meu-painel/plugins/cards -path "*/scripts/*.sh" -exec chmod 0750 {} +

# Recarrega o cofre de integridade no proximo boot do servico caso seja atualizacao
rm -f /var/lib/meu-painel/integridade.enc

systemctl daemon-reload
systemctl enable meu-painel.service
systemctl restart meu-painel.service

IP_LOCAL=$(hostname -I | awk '{print $1}')
echo "=================================================================="
echo " Meu Painel v1.0.0 instalado e ativo!"
echo " Acesse: https://${IP_LOCAL:-localhost}:8080"
echo " Usuario padrao: admin | Senha inicial: admin (altere no 1o login)"
echo "=================================================================="
EOF
chmod 0755 "${DIR_BUILD}/DEBIAN/postinst"

# Script prerm (executado antes de remover o pacote)
cat << 'EOF' > "${DIR_BUILD}/DEBIAN/prerm"
#!/usr/bin/env bash
set -e
if [ "$1" = "remove" ] || [ "$1" = "purge" ]; then
  systemctl stop meu-painel.service 2>/dev/null || true
  systemctl disable meu-painel.service 2>/dev/null || true
fi
EOF
chmod 0755 "${DIR_BUILD}/DEBIAN/prerm"

# Script postrm (limpeza no purge)
cat << 'EOF' > "${DIR_BUILD}/DEBIAN/postrm"
#!/usr/bin/env bash
set -e
systemctl daemon-reload 2>/dev/null || true
if [ "$1" = "purge" ]; then
  rm -rf /var/lib/meu-painel /etc/meu-painel /opt/meu-painel
  rm -f /var/log/meu-painel-audit.log
fi
EOF
chmod 0755 "${DIR_BUILD}/DEBIAN/postrm"

echo "==> Construindo pacote ${PACOTE}.deb..."
dpkg-deb --build --root-owner-group "${DIR_BUILD}" "dist/${PACOTE}.deb"

echo "==> Gerando SHA256SUMS..."
(cd dist && sha256sum "${PACOTE}.deb" > "${PACOTE}.deb.sha256")

echo "✅ Pacote gerado com sucesso: dist/${PACOTE}.deb"
