#!/usr/bin/env bash
set -euo pipefail
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

ACAO="${PARAM_ACAO:-ler}"
PART="${PARAM_PARTICAO:-}"
PONTO="${PARAM_PONTO:-}"

if [[ "$ACAO" == "ler" ]]; then
  cat /etc/fstab
  exit 0
fi

if [[ ! "$PART" =~ ^[a-zA-Z0-9_-]{1,32}$ ]]; then
  echo "Partição inválida." >&2
  exit 1
fi

DEV="/dev/${PART}"
UUID=$(blkid -s UUID -o value "$DEV" || true)

if [[ "$ACAO" == "adicionar" ]]; then
  if [[ ! "$PONTO" =~ ^/[a-zA-Z0-9._/-]{1,120}$ ]]; then
    echo "Ponto de montagem inválido." >&2
    exit 1
  fi
  FSTYPE=$(blkid -s TYPE -o value "$DEV" || echo "auto")
  if [[ -n "$UUID" ]]; then
    grep -v "UUID=${UUID}" /etc/fstab > /tmp/fstab.tmp || true
    echo "UUID=${UUID}  ${PONTO}  ${FSTYPE}  defaults,nofail  0  2" >> /tmp/fstab.tmp
    mv /tmp/fstab.tmp /etc/fstab
  else
    grep -v "^${DEV}[[:space:]]" /etc/fstab > /tmp/fstab.tmp || true
    echo "${DEV}  ${PONTO}  ${FSTYPE}  defaults,nofail  0  2" >> /tmp/fstab.tmp
    mv /tmp/fstab.tmp /etc/fstab
  fi
  systemctl daemon-reload
  echo "Entrada persistente salva em /etc/fstab para ${DEV}."
elif [[ "$ACAO" == "remover" ]]; then
  if [[ -n "$UUID" ]]; then
    grep -v "UUID=${UUID}" /etc/fstab > /tmp/fstab.tmp || true
    mv /tmp/fstab.tmp /etc/fstab
  fi
  grep -v "^${DEV}[[:space:]]" /etc/fstab > /tmp/fstab.tmp || true
  mv /tmp/fstab.tmp /etc/fstab
  systemctl daemon-reload
  echo "Entrada removida de /etc/fstab para ${DEV}."
else
  echo "Ação fstab inválida." >&2
  exit 1
fi
