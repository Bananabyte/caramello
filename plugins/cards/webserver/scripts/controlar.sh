#!/usr/bin/env bash
set -euo pipefail

SRV="${PARAM_SERVIDOR:-}"
ACAO="${PARAM_ACAO:-}"

UNIT="$SRV"
if [[ "$SRV" == "openlitespeed" ]]; then
  UNIT="lsws"
fi

case "$SRV" in
  nginx|apache2|openlitespeed|lighttpd) ;;
  *) echo "Servidor inválido." >&2; exit 1 ;;
esac

case "$ACAO" in
  start|stop|restart)
    systemctl "$ACAO" "$UNIT"
    echo "Serviço $SRV ($ACAO) executado com sucesso."
    ;;
  test)
    if [[ "$SRV" == "nginx" ]]; then
      nginx -t 2>&1
    elif [[ "$SRV" == "apache2" ]]; then
      apache2ctl configtest 2>&1
    elif [[ "$SRV" == "lighttpd" ]]; then
      lighttpd -t -f /etc/lighttpd/lighttpd.conf 2>&1
    else
      /usr/local/lsws/bin/lswsctrl status 2>&1
    fi
    ;;
  *)
    echo "Ação inválida." >&2
    exit 1
    ;;
esac
