#!/usr/bin/env bash
set -euo pipefail
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

PART="${PARAM_PARTICAO:-}"
if [[ ! "$PART" =~ ^[a-zA-Z0-9_-]{1,32}$ ]]; then
  echo "Nome de partição inválido." >&2
  exit 1
fi

DEV="/dev/${PART}"
PONTO=$(findmnt -n -o TARGET "$DEV" || true)

case "$PONTO" in
  /|/boot|/boot/efi|/etc|/usr|/var|/home|/opt)
    echo "Bloqueado: partição crítica do sistema ($PONTO)." >&2
    exit 1
    ;;
esac

if [[ -z "$PONTO" ]]; then
  echo "A partição $DEV já está desmontada."
  exit 0
fi

umount "$DEV"
echo "Partição $DEV desmontada de $PONTO."
