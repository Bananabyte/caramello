#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Empacotador de Plugins Avulsos (.zip) + SHA256SUMS.txt — Meu Painel v1.0.0
# Gera pacotes prontos para publicacao no GitHub Releases e importacao via UI
# ==============================================================================

OUT_DIR="dist/plugins-zip"
rm -rf "${OUT_DIR}"
mkdir -p "${OUT_DIR}"

if [ ! -d "plugins/cards" ]; then
  echo "Erro: execute este script a partir da raiz do projeto (~/meu-painel)."
  exit 1
fi

echo "==> Gerando pacotes .zip dos plugins..."
for dir in plugins/cards/*/; do
  [ -d "$dir" ] || continue
  nome=$(basename "$dir")
  if [ ! -f "${dir}manifest.json" ]; then
    echo "Ignorando ${nome} (sem manifest.json)"
    continue
  fi

  chmod +x "${dir}scripts/"*.sh 2>/dev/null || true
  (cd plugins/cards && zip -rq "../../${OUT_DIR}/${nome}-v1.0.0.zip" "${nome}/")
  echo "  -> ${OUT_DIR}/${nome}-v1.0.0.zip"
done

echo "==> Gerando arquivo de verificacao SHA256SUMS.txt..."
(cd "${OUT_DIR}" && sha256sum *.zip > SHA256SUMS.txt)

echo "✅ Todos os plugins empacotados em ${OUT_DIR}/"
cat "${OUT_DIR}/SHA256SUMS.txt"
