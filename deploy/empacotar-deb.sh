#!/usr/bin/env bash
set -euo pipefail

APP="caramello"
VERSAO="1.1.1"
ARQ="amd64"
PKG_DIR="dist/${APP}_${VERSAO}_${ARQ}"
PLUGINS_BASE="rede usuarios discos firewall"

echo "==> Limpando build anterior..."
rm -rf "${PKG_DIR}" "dist/${APP}_${VERSAO}_${ARQ}.deb"
mkdir -p "${PKG_DIR}/DEBIAN" \
         "${PKG_DIR}/opt/${APP}/plugins/cards" \
         "${PKG_DIR}/etc/${APP}" \
         "${PKG_DIR}/etc/ssl/${APP}" \
         "${PKG_DIR}/var/lib/${APP}" \
         "${PKG_DIR}/etc/systemd/system"

echo "==> Compilando binario Go estatico (${APP})..."
CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -ldflags="-s -w" -o "${PKG_DIR}/opt/${APP}/${APP}" .
chmod 0755 "${PKG_DIR}/opt/${APP}/${APP}"

echo "==> Copiando unit systemd..."
cp deploy/meu-painel.service "${PKG_DIR}/etc/systemd/system/${APP}.service"
chmod 0644 "${PKG_DIR}/etc/systemd/system/${APP}.service"

echo "==> Empacotando plugins essenciais (${PLUGINS_BASE})..."
for p in ${PLUGINS_BASE}; do
  if [ -d "plugins/cards/${p}" ]; then
    cp -r "plugins/cards/${p}" "${PKG_DIR}/opt/${APP}/plugins/cards/"
  fi
done

cat << CONTROL > "${PKG_DIR}/DEBIAN/control"
Package: ${APP}
Version: ${VERSAO}
Section: admin
Priority: optional
Architecture: ${ARQ}
Depends: systemd, openssl, python3, iproute2, util-linux
Maintainer: Bananabyte <contato@bananabyte.com.br>
Description: Caramello — Your best companel
 Painel leve e modular de administracao e monitoramento de servidores
 Linux Debian em binario unico Go com cofre criptografico AES-256-GCM.
CONTROL

cat << 'POSTINST' > "${PKG_DIR}/DEBIAN/postinst"
#!/usr/bin/env bash
set -e

mkdir -p /opt/caramello/plugins/cards /etc/caramello /etc/ssl/caramello /var/lib/caramello
chown -R root:root /opt/caramello /etc/caramello /etc/ssl/caramello /var/lib/caramello
chmod 0750 /opt/caramello /etc/caramello /etc/ssl/caramello
chmod 0700 /var/lib/caramello
chmod 0755 /opt/caramello/caramello

find /opt/caramello/plugins/cards -type d -exec chmod 0750 {} +
find /opt/caramello/plugins/cards -type f -exec chmod 0640 {} +
find /opt/caramello/plugins/cards -type f \( -name "*.sh" -o -name "*.py" \) -exec chmod 0750 {} +

systemctl daemon-reload
systemctl enable caramello.service >/dev/null 2>&1 || true
systemctl restart caramello.service
sleep 1

IP_LOCAL=$(hostname -I | awk '{print $1}')
echo "=================================================================="
echo " Caramello v1.1.1 — Your best companel instalado e ativo!"
echo " Acesse: https://${IP_LOCAL:-localhost}:8080"
echo " Veja a senha inicial gerada com: sudo journalctl -u caramello -n 20"
echo "=================================================================="
POSTINST
chmod 0755 "${PKG_DIR}/DEBIAN/postinst"

cat << 'PRERM' > "${PKG_DIR}/DEBIAN/prerm"
#!/usr/bin/env bash
set -e
if [ "$1" = "remove" ] || [ "$1" = "purge" ]; then
  systemctl stop caramello.service >/dev/null 2>&1 || true
  systemctl disable caramello.service >/dev/null 2>&1 || true
fi
PRERM
chmod 0755 "${PKG_DIR}/DEBIAN/prerm"

cat << 'POSTRM' > "${PKG_DIR}/DEBIAN/postrm"
#!/usr/bin/env bash
set -e
systemctl daemon-reload >/dev/null 2>&1 || true
if [ "$1" = "purge" ]; then
  rm -rf /opt/caramello /etc/caramello /etc/ssl/caramello /var/lib/caramello /var/log/meu-painel-audit.log
fi
POSTRM
chmod 0755 "${PKG_DIR}/DEBIAN/postrm"

echo "==> Construindo pacote ${APP}_${VERSAO}_${ARQ}.deb..."
dpkg-deb --build --root-owner-group "${PKG_DIR}"
sha256sum "dist/${APP}_${VERSAO}_${ARQ}.deb" > "dist/${APP}_${VERSAO}_${ARQ}.deb.sha256"
echo "✅ Pacote gerado com sucesso: dist/${APP}_${VERSAO}_${ARQ}.deb"
