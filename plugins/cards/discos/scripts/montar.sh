#!/usr/bin/env bash
set -euo pipefail
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

PART="${PARAM_PARTICAO:-}"
PONTO="${PARAM_PONTO:-}"
ADD_FSTAB="${PARAM_FSTAB:-0}"

if [[ ! "$PART" =~ ^[a-zA-Z0-9_-]{1,32}$ ]]; then
  echo "Nome de partição inválido." >&2
  exit 1
fi

if [[ ! "$PONTO" =~ ^/[a-zA-Z0-9._/-]{1,120}$ ]]; then
  echo "Ponto de montagem inválido (use caminho absoluto como /mnt/dados)." >&2
  exit 1
fi

case "$PONTO" in
  /|/boot|/boot/efi|/etc|/usr|/var|/bin|/sbin|/lib|/root|/proc|/sys|/dev)
    echo "Ponto de montagem protegido pelo sistema." >&2
    exit 1
    ;;
esac

DEV="/dev/${PART}"
if [[ ! -b "$DEV" ]]; then
  echo "Dispositivo $DEV não encontrado." >&2
  exit 1
fi

mkdir -p "$PONTO"
mount "$DEV" "$PONTO"

if [[ "$ADD_FSTAB" == "1" ]]; then
  UUID=$(blkid -s UUID -o value "$DEV" || true)
  FSTYPE=$(blkid -s TYPE -o value "$DEV" || echo "auto")
  if [[ -n "$UUID" ]] && ! grep -q "UUID=${UUID}" /etc/fstab; then
    echo "UUID=${UUID}  ${PONTO}  ${FSTYPE}  defaults,nofail  0  2" >> /etc/fstab
  fi
fi

echo "Partição ${DEV} montada em ${PONTO}."
