#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import os
import shutil
import subprocess

os.environ["PATH"] = "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:" + os.environ.get("PATH", "")

if not shutil.which("redis-cli"):
    raise SystemExit("redis-cli não encontrado no sistema.")

res = subprocess.run(["redis-cli", "FLUSHALL"], capture_output=True, text=True, timeout=6)
if res.returncode != 0 or "OK" not in (res.stdout or ""):
    raise SystemExit(res.stderr.strip() or res.stdout.strip() or "Erro ao limpar cache Redis (verifique se exige senha requirepass).")

print("Cache Redis limpo com sucesso (FLUSHALL).")
PY
