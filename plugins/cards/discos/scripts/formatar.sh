#!/usr/bin/env bash
set -euo pipefail
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

PART="${PARAM_PARTICAO:-}"
FSTYPE="${PARAM_FSTYPE:-ext4}"
LABEL="${PARAM_LABEL:-}"

if [[ ! "$PART" =~ ^[a-zA-Z0-9_-]{1,32}$ ]]; then
  echo "Nome de partição inválido." >&2
  exit 1
fi

DEV="/dev/${PART}"
if [[ ! -b "$DEV" ]]; then
  echo "Dispositivo $DEV não encontrado." >&2
  exit 1
fi

PONTO=$(findmnt -n -o TARGET "$DEV" || true)
case "$PONTO" in
  /|/boot|/boot/efi|/etc|/usr|/var|/home|/opt)
    echo "Bloqueado: não é permitido formatar partição crítica do sistema ($PONTO)." >&2
    exit 1
    ;;
esac

if [[ -n "$PONTO" ]]; then
  umount "$DEV"
fi
swapoff "$DEV" 2>/dev/null || true

case "$FSTYPE" in
  ext4)
    if [[ -n "$LABEL" ]]; then mkfs.ext4 -F -L "$LABEL" "$DEV"; else mkfs.ext4 -F "$DEV"; fi
    ;;
  xfs)
    if [[ -n "$LABEL" ]]; then mkfs.xfs -f -L "$LABEL" "$DEV"; else mkfs.xfs -f "$DEV"; fi
    ;;
  btrfs)
    if [[ -n "$LABEL" ]]; then mkfs.btrfs -f -L "$LABEL" "$DEV"; else mkfs.btrfs -f "$DEV"; fi
    ;;
  ntfs)
    if [[ -n "$LABEL" ]]; then mkfs.ntfs -F -L "$LABEL" "$DEV"; else mkfs.ntfs -F "$DEV"; fi
    ;;
  vfat)
    if [[ -n "$LABEL" ]]; then mkfs.vfat -F 32 -n "$LABEL" "$DEV"; else mkfs.vfat -F 32 "$DEV"; fi
    ;;
  swap)
    if [[ -n "$LABEL" ]]; then mkswap -L "$LABEL" "$DEV"; else mkswap "$DEV"; fi
    ;;
  *)
    echo "Sistema de arquivos não suportado: $FSTYPE" >&2
    exit 1
    ;;
esac

echo "Partição $DEV formatada com sucesso em $FSTYPE."
