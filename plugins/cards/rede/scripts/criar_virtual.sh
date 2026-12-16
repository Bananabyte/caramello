#!/usr/bin/env bash
set -euo pipefail

TIPO="${PARAM_TIPO:-}"
NOME="${PARAM_NOME:-}"
PAI="${PARAM_PAI:-}"
VLAN_ID="${PARAM_VLAN_ID:-}"

if [[ -z "$NOME" || ! "$NOME" =~ ^[a-zA-Z0-9._-]{1,15}$ ]]; then
  echo "Nome de interface virtual inválido (máx. 15 caracteres alfanuméricos)." >&2
  exit 1
fi

if nmcli -t -f NAME connection show | grep -Fxq "$NOME"; then
  echo "Já existe uma conexão com o nome '$NOME'." >&2
  exit 1
fi

if [[ "$TIPO" == "vlan" ]]; then
  if [[ -z "$PAI" || ! "$PAI" =~ ^[a-zA-Z0-9._-]{1,32}$ ]]; then
    echo "Selecione uma interface física pai válida para a VLAN." >&2
    exit 1
  fi

  if [[ -z "$VLAN_ID" || ! "$VLAN_ID" =~ ^[0-9]{1,4}$ ]] || (( VLAN_ID < 1 || VLAN_ID > 4094 )); then
    echo "ID da VLAN deve ser um número entre 1 e 4094." >&2
    exit 1
  fi

  nmcli connection add type vlan con-name "$NOME" ifname "$NOME" dev "$PAI" id "$VLAN_ID" >/dev/null
  nmcli connection up "$NOME" >/dev/null || true
  echo "VLAN $NOME (ID $VLAN_ID em $PAI) criada com sucesso."

elif [[ "$TIPO" == "bridge" ]]; then
  nmcli connection add type bridge con-name "$NOME" ifname "$NOME" stp no >/dev/null

  if [[ -n "$PAI" ]]; then
    if [[ ! "$PAI" =~ ^[a-zA-Z0-9._-]{1,32}$ ]]; then
      echo "Interface escrava inválida." >&2
      exit 1
    fi
    nmcli connection add type bridge-slave con-name "${NOME}-port-${PAI}" ifname "$PAI" master "$NOME" >/dev/null
  fi

  nmcli connection up "$NOME" >/dev/null || true
  echo "Bridge $NOME criada com sucesso."
else
  echo "Tipo de interface virtual inválido." >&2
  exit 1
fi
