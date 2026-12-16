#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import json
import os
import re
import shutil
import subprocess

# 1. GPU NVIDIA
gpu = {"disponivel": False, "nome": "", "vram": ""}
if shutil.which("nvidia-smi"):
    r_gpu = subprocess.run(
        ["nvidia-smi", "--query-gpu=name,memory.total", "--format=csv,noheader"],
        capture_output=True, text=True
    )
    if r_gpu.returncode == 0 and r_gpu.stdout.strip():
        partes = [p.strip() for p in r_gpu.stdout.splitlines()[0].split(",")]
        gpu["disponivel"] = True
        gpu["nome"] = partes[0] if len(partes) > 0 else "NVIDIA GPU"
        gpu["vram"] = partes[1] if len(partes) > 1 else ""

# 2. Ollama
ollama_bin = shutil.which("ollama")
if not ollama_bin:
    for p in ("/usr/local/bin/ollama", "/usr/bin/ollama"):
        if os.path.isfile(p) and os.access(p, os.X_OK):
            ollama_bin = p
            break

host = "127.0.0.1"
porta = "11434"
override_file = "/etc/systemd/system/ollama.service.d/override.conf"
if os.path.isfile(override_file):
    try:
        with open(override_file, "r", encoding="utf-8") as f:
            txt = f.read()
        m = re.search(r'OLLAMA_HOST=([^"\s]+)', txt)
        if m:
            val = m.group(1)
            if ":" in val:
                h, p = val.rsplit(":", 1)
                host = h or "0.0.0.0"
                porta = p or "11434"
            else:
                host = val
    except Exception:
        pass

ollama = {
    "instalado": bool(ollama_bin),
    "ativo": False,
    "versao": "",
    "host": host,
    "porta": porta
}

modelos = []
if ollama_bin:
    rv = subprocess.run([ollama_bin, "--version"], capture_output=True, text=True)
    if rv.returncode == 0:
        m_ver = re.search(r"([0-9]+\.[0-9]+\.[0-9]+)", rv.stdout + rv.stderr)
        if m_ver:
            ollama["versao"] = f"v{m_ver.group(1)}"

    if shutil.which("systemctl"):
        rs = subprocess.run(["systemctl", "is-active", "ollama"], capture_output=True, text=True)
        ollama["ativo"] = rs.stdout.strip() == "active"

    if ollama["ativo"]:
        rl = subprocess.run([ollama_bin, "list"], capture_output=True, text=True)
        if rl.returncode == 0:
            lines = rl.stdout.splitlines()
            for line in lines[1:]:
                cols = re.split(r"\s{2,}", line.strip())
                if len(cols) >= 4:
                    modelos.append({
                        "nome": cols[0],
                        "tamanho": cols[2],
                        "modificado": cols[3]
                    })

# 3. Llama.cpp
llama_bin = shutil.which("llama-cli") or shutil.which("llama-server")
if not llama_bin:
    for p in ("/usr/local/bin/llama-cli", "/usr/local/bin/llama-server"):
        if os.path.isfile(p) and os.access(p, os.X_OK):
            llama_bin = p
            break

llamacpp = {
    "instalado": bool(llama_bin),
    "caminho": llama_bin or "",
    "versao": ""
}
if llama_bin:
    rlv = subprocess.run([llama_bin, "--version"], capture_output=True, text=True)
    m_lv = re.search(r"version:\s*([0-9]+)", rlv.stdout + rlv.stderr)
    if m_lv:
        llamacpp["versao"] = f"b{m_lv.group(1)}"

print(json.dumps({
    "gpu": gpu,
    "ollama": ollama,
    "llamacpp": llamacpp,
    "modelos": modelos
}))
PY
