#!/usr/bin/env bash
set -euo pipefail

VERSAO="1.1.1"
OUT_DIR="dist/plugins-zip"

rm -rf "${OUT_DIR}"
mkdir -p "${OUT_DIR}"

echo "==> Gerando pacotes .zip dos plugins do Caramello..."
for dir in plugins/cards/*; do
  [ -d "${dir}" ] || continue
  nome=$(basename "${dir}")
  if [ ! -f "${dir}/manifest.json" ]; then
    echo "Ignorando ${nome} (sem manifest.json)"
    continue
  fi
  echo "  -> ${OUT_DIR}/${nome}-v${VERSAO}.zip"
  (cd plugins/cards && zip -qr "../../${OUT_DIR}/${nome}-v${VERSAO}.zip" "${nome}")
done

echo "==> Gerando arquivo de verificacao SHA256SUMS.txt..."
(cd "${OUT_DIR}" && sha256sum *.zip > SHA256SUMS.txt)
chown -R bananabyte:bananabyte "${OUT_DIR}"
echo "✅ Todos os plugins empacotados em ${OUT_DIR}/"
