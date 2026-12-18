#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import json, os, shutil, socket

load_1m = 0.0
try:
    with open("/proc/loadavg") as f:
        load_1m = float(f.read().split()[0])
except Exception:
    pass

mem_pct = 0.0
try:
    info = {}
    with open("/proc/meminfo") as f:
        for line in f:
            parts = line.split()
            if len(parts) >= 2:
                info[parts[0].rstrip(":")] = int(parts[1])
    total = info.get("MemTotal", 0)
    avail = info.get("MemAvailable", info.get("MemFree", 0))
    if total > 0:
        mem_pct = round(((total - avail) / total) * 100.0, 1)
except Exception:
    pass

disk_pct = 0.0
try:
    u = shutil.disk_usage("/")
    if u.total > 0:
        disk_pct = round((u.used / u.total) * 100.0, 1)
except Exception:
    pass

uptime_sec = 0
try:
    with open("/proc/uptime") as f:
        uptime_sec = int(float(f.read().split()[0]))
except Exception:
    pass

print(json.dumps({
    "ok": True,
    "hostname": socket.gethostname(),
    "load_1m": load_1m,
    "mem_used_pct": mem_pct,
    "disk_used_pct": disk_pct,
    "uptime_sec": uptime_sec
}))
PY
