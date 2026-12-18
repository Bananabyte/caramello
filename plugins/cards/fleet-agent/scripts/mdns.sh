#!/usr/bin/env bash
set -euo pipefail
ACTION="${PARAM_ACTION:-}"
AVAHI_SVC="/etc/avahi/services/caramello.service"
command -v avahi-daemon >/dev/null 2>&1 || { echo '{"ok":false,"error":"avahi-daemon not installed"}'; exit 1; }
if [ "$ACTION" = "enable" ]; then
  TLS_FP=$(echo | openssl s_client -connect 127.0.0.1:8080 2>/dev/null | openssl x509 -noout -fingerprint -sha256 2>/dev/null | cut -d'=' -f2 | tr -d ':' | tr '[:upper:]' '[:lower:]' || true)
  [ -n "$TLS_FP" ] || TLS_FP="unknown"
  mkdir -p /etc/avahi/services
  printf '<?xml version="1.0" standalone="no"?>\n<!DOCTYPE service-group SYSTEM "avahi-service.dtd">\n<service-group>\n  <name replace-wildcards="yes">Caramello on %%h</name>\n  <service>\n    <type>_caramello._tcp</type>\n    <port>8080</port>\n    <txt-record>version=1.1.1</txt-record>\n    <txt-record>fp=%s</txt-record>\n  </service>\n</service-group>\n' "$TLS_FP" > "$AVAHI_SVC"
  systemctl enable --now avahi-daemon >/dev/null 2>&1 || true
  systemctl reload avahi-daemon >/dev/null 2>&1 || systemctl restart avahi-daemon
  echo '{"ok":true,"mdns_active":true}'
else
  rm -f "$AVAHI_SVC"
  systemctl reload avahi-daemon >/dev/null 2>&1 || true
  echo '{"ok":true,"mdns_active":false}'
fi
