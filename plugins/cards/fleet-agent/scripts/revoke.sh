#!/usr/bin/env bash
set -euo pipefail
HUB_ID="${PARAM_HUB_ID:-}"
STATE_FILE="/etc/caramello/fleet-agent.json"
[[ "$HUB_ID" =~ ^[a-zA-Z0-9._-]+$ ]] || { echo '{"ok":false,"error":"invalid hub id"}'; exit 1; }
python3 -c 'import json,os,sys; p,t=sys.argv[1],sys.argv[2]; d=json.load(open(p)) if os.path.exists(p) else {"paired_hubs":[]}; d["paired_hubs"]=[h for h in d.get("paired_hubs",[]) if h.get("id")!=t]; json.dump(d,open(p,"w")); os.chmod(p,0o600); print("{\"ok\":true}")' "$STATE_FILE" "$HUB_ID"
