#!/usr/bin/env bash
set -euo pipefail
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

USER_VB="${PARAM_VBOX_USER:-root}"
VM_ID="${PARAM_VM_ID:-}"
ACAO="${PARAM_ACAO:-}"

if [[ ! "$VM_ID" =~ ^[a-zA-Z0-9._-]{1,64}$ ]]; then
  echo "UUID de VM inválido." >&2
  exit 1
fi

run_vb() {
  if [[ "$USER_VB" == "root" || "$EUID" -ne 0 ]]; then
    VBoxManage "$@"
  else
    runuser -u "$USER_VB" -- VBoxManage "$@"
  fi
}

case "$ACAO" in
  start)
    run_vb startvm "$VM_ID" --type headless
    ;;
  acpipowerbutton|reset|poweroff|pause|resume|savestate)
    run_vb controlvm "$VM_ID" "$ACAO"
    ;;
  *)
    echo "Ação de energia inválida." >&2
    exit 1
    ;;
esac
