#!/usr/bin/env bash
set -euo pipefail

IFACE="${PARAM_INTERFACE:-}"
CON="${PARAM_CONEXAO:-}"
METODO="${PARAM_METODO:-auto}"
IP_CIDR="${PARAM_IP_CIDR:-}"
GATEWAY="${PARAM_GATEWAY:-}"
DNS="${PARAM_DNS:-}"

if [[ -z "$IFACE" ]]; then
  echo "Interface não informada." >&2
  exit 1
fi

if [[ ! "$IFACE" =~ ^[a-zA-Z0-9._-]{1,32}$ ]]; then
  echo "Nome de interface inválido." >&2
  exit 1
fi

if [[ -n "$DNS" && ! "$DNS" =~ ^[0-9a-fA-F.:,]+$ ]]; then
  echo "Formato de DNS inválido." >&2
  exit 1
fi

if [[ -z "$CON" || "$CON" == "--" ]]; then
  CON="painel-${IFACE}"
  if ! nmcli -t -f NAME connection show | grep -Fxq "$CON"; then
    nmcli connection add type ethernet ifname "$IFACE" con-name "$CON" >/dev/null
  fi
fi

if [[ "$METODO" == "manual" ]]; then
  if [[ -z "$IP_CIDR" || ! "$IP_CIDR" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}/[0-9]{1,2}$ ]]; then
    echo "IPv4/CIDR inválido (exemplo: 192.168.1.50/24)." >&2
    exit 1
  fi

  if [[ -n "$GATEWAY" && ! "$GATEWAY" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]]; then
    echo "Endereço de Gateway inválido." >&2
    exit 1
  fi

  if [[ -n "$GATEWAY" ]]; then
    nmcli connection modify "$CON" ipv4.method manual ipv4.addresses "$IP_CIDR" ipv4.gateway "$GATEWAY"
  else
    nmcli connection modify "$CON" ipv4.method manual ipv4.addresses "$IP_CIDR" ipv4.gateway ""
  fi
elif [[ "$METODO" == "auto" ]]; then
  nmcli connection modify "$CON" ipv4.method auto ipv4.addresses "" ipv4.gateway ""
else
  echo "Método IPv4 inválido." >&2
  exit 1
fi

if [[ -n "$DNS" ]]; then
  nmcli connection modify "$CON" ipv4.dns "$DNS" ipv4.ignore-auto-dns yes
else
  nmcli connection modify "$CON" ipv4.dns "" ipv4.ignore-auto-dns no
fi

nmcli connection up "$CON" >/dev/null
echo "Configuração aplicada com sucesso na conexão $CON."
