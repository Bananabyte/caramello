#!/usr/bin/env bash
set -euo pipefail

HOST="${PARAM_HOST:-127.0.0.1}"
PORTA="${PARAM_PORTA:-11434}"

if [[ "$HOST" != "127.0.0.1" && "$HOST" != "0.0.0.0" ]]; then
  echo "Host inválido. Use 127.0.0.1 ou 0.0.0.0." >&2
  exit 1
fi

if [[ ! "$PORTA" =~ ^[0-9]{4,5}$ ]] || (( PORTA < 1024 || PORTA > 65535 )); then
  echo "Porta inválida." >&2
  exit 1
fi

mkdir -p /etc/systemd/system/ollama.service.d
cat > /etc/systemd/system/ollama.service.d/override.conf << EOF
[Service]
Environment="OLLAMA_HOST=${HOST}:${PORTA}"
EOF

systemctl daemon-reload
systemctl restart ollama
echo "OLLAMA_HOST configurado para ${HOST}:${PORTA}."
