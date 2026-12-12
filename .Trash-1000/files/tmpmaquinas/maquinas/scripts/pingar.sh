#!/usr/bin/env bash
set -euo pipefail

IP="${PARAM_IP:-}"

if [[ -z "$IP" || ! "$IP" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]]; then
  echo "Endereço IPv4 inválido." >&2
  exit 1
fi

SAIDA=$(ping -c 2 -W 1 "$IP" 2>&1) || {
  echo "Host $IP inacessível ou bloqueando ICMP (ping)." >&2
  exit 1
}

RTT=$(echo "$SAIDA" | awk -F'/' '/rtt|round-trip/ {print $5 " ms"}')
if [[ -n "$RTT" ]]; then
  echo "Host $IP online — latência média: $RTT"
else
  echo "Host $IP respondeu ao ping com sucesso."
fi
