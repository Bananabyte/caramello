#!/usr/bin/env bash
set -euo pipefail
AVAHI_SVC="/etc/avahi/services/caramello.service"
STATE_FILE="/etc/caramello/fleet-agent.json"
AVAHI_INST="false"; command -v avahi-daemon >/dev/null 2>&1 && AVAHI_INST="true"
MDNS_ACT="false"; [ -f "$AVAHI_SVC" ] && systemctl is-active --quiet avahi-daemon 2>/dev/null && MDNS_ACT="true"
TLS_FP=$(echo | openssl s_client -connect 127.0.0.1:8080 2>/dev/null | openssl x509 -noout -fingerprint -sha256 2>/dev/null | cut -d'=' -f2 | tr -d ':' | tr '[:upper:]' '[:lower:]' || true)
[ -n "$TLS_FP" ] || TLS_FP="unavailable"
mkdir -p /etc/caramello
[ -f "$STATE_FILE" ] || { echo '{"paired_hubs":[]}' > "$STATE_FILE"; chmod 0600 "$STATE_FILE"; }
python3 -c 'import json,sys,socket; d=json.load(open(sys.argv[4])); print(json.dumps({"hostname":socket.gethostname(),"avahi_installed":sys.argv[1]=="true","mdns_active":sys.argv[2]=="true","tls_fingerprint":sys.argv[3],"paired_hubs":d.get("paired_hubs",[])}))' "$AVAHI_INST" "$MDNS_ACT" "$TLS_FP" "$STATE_FILE"
