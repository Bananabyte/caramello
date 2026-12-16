#!/usr/bin/env bash
set -euo pipefail

MOTOR="${PARAM_MOTOR:-ufw}"
ACAO="${PARAM_ACAO:-}"

if [[ "$ACAO" != "ativar" && "$ACAO" != "desativar" ]]; then
  echo "Ação inválida (use ativar ou desativar)." >&2
  exit 1
fi

if [[ "$MOTOR" == "ufw" ]]; then
  if [[ "$ACAO" == "ativar" ]]; then
    ufw --force enable >/dev/null
    echo "Firewall UFW ativado com sucesso."
  else
    ufw disable >/dev/null
    echo "Firewall UFW desativado."
  fi
elif [[ "$MOTOR" == "firewalld" ]]; then
  if [[ "$ACAO" == "ativar" ]]; then
    systemctl enable --now firewalld >/dev/null
    echo "Firewalld ativado com sucesso."
  else
    systemctl stop firewalld >/dev/null
    echo "Firewalld desativado."
  fi
else
  echo "Motor de firewall não suportado." >&2
  exit 1
fi
