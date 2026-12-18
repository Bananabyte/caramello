#!/usr/bin/env bash
set -euo pipefail
STATE_FILE="/etc/caramello/fleet-agent.json"
mkdir -p /etc/caramello
RAW_TOKEN=$(openssl rand -hex 20)
TOKEN_HASH=$(printf '%s' "$RAW_TOKEN" | sha256sum | awk '{print $1}')
EXPIRES_AT=$(( $(date +%s) + 300 ))
python3 -c 'import json,os,sys; p,h,e=sys.argv[1],sys.argv[2],int(sys.argv[3]); d=json.load(open(p)) if os.path.exists(p) else {"paired_hubs":[]}; d["pending_token"]={"hash":h,"expires_at":e}; json.dump(d,open(p,"w")); os.chmod(p,0o600)' "$STATE_FILE" "$TOKEN_HASH" "$EXPIRES_AT"
echo "{\"ok\":true,\"token\":\"${RAW_TOKEN}\",\"expires_in\":300}"
