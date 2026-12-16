#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import json
import os
import re
import shutil
import subprocess

def run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True)

docker_bin = shutil.which("docker")
if not docker_bin:
    for p in ("/usr/bin/docker", "/usr/local/bin/docker"):
        if os.path.isfile(p) and os.access(p, os.X_OK):
            docker_bin = p
            break

if not docker_bin:
    print(json.dumps({
        "instalado": False,
        "servico_ativo": False,
        "compose_instalado": False,
        "stacks": [],
        "containers": []
    }))
    raise SystemExit(0)

ps = run([docker_bin, "ps", "-a", "--no-trunc=false", "--format", "{{.ID}}	{{.Names}}	{{.Image}}	{{.State}}	{{.Status}}	{{.Ports}}"])
if ps.returncode != 0:
    print(json.dumps({
        "instalado": True,
        "servico_ativo": False,
        "compose_instalado": False,
        "stacks": [],
        "containers": []
    }))
    raise SystemExit(0)

compose_ok = False
if run([docker_bin, "compose", "version"]).returncode == 0:
    compose_ok = True
elif shutil.which("docker-compose") or os.path.isfile("/usr/bin/docker-compose"):
    compose_ok = True

stacks_dir = "/opt/meu-painel-stacks"
stacks = []
if os.path.isdir(stacks_dir):
    for nome in sorted(os.listdir(stacks_dir)):
        yml_path = os.path.join(stacks_dir, nome, "docker-compose.yml")
        if os.path.isfile(yml_path):
            try:
                with open(yml_path, "r", encoding="utf-8") as f:
                    conteudo = f.read()
                servicos = re.findall(r"^\s{2}([a-zA-Z0-9_.-]+):\s*$", conteudo, re.MULTILINE)
                stacks.append({
                    "nome": nome,
                    "servicos": ", ".join(servicos) if servicos else "definido",
                    "yaml": conteudo
                })
            except Exception:
                pass

stats_map = {}
st = run([docker_bin, "stats", "--no-stream", "--format", "{{.ID}}	{{.CPUPerc}}	{{.MemUsage}}"])
if st.returncode == 0:
    for line in st.stdout.splitlines():
        parts = line.split("	")
        if len(parts) == 3:
            cid, cpu, mem = parts
            mem_curta = mem.split("/")[0].strip()
            stats_map[cid[:12]] = {"cpu": cpu.strip(), "memoria": mem_curta}

containers = []
for line in ps.stdout.splitlines():
    parts = line.split("	")
    if len(parts) >= 5:
        cid = parts[0].strip()
        nome = parts[1].strip()
        imagem = parts[2].strip()
        state = parts[3].strip().lower()
        status = parts[4].strip()
        portas_raw = parts[5].strip() if len(parts) > 5 else ""

        portas_limpas = []
        for p in portas_raw.split(","):
            p = p.strip()
            if "->" in p:
                host_side = p.split("->")[0]
                portas_limpas.append(host_side.split(":")[-1])
        portas_str = ", ".join(dict.fromkeys(portas_limpas))

        st_info = stats_map.get(cid[:12], {"cpu": "0.0%", "memoria": "0B"})
        containers.append({
            "id": cid,
            "nome": nome,
            "imagem": imagem,
            "ativo": state == "running",
            "status": status,
            "portas": portas_str,
            "cpu": st_info["cpu"],
            "memoria": st_info["memoria"]
        })

containers.sort(key=lambda x: (not x["ativo"], x["nome"].lower()))
print(json.dumps({
    "instalado": True,
    "servico_ativo": True,
    "compose_instalado": compose_ok,
    "stacks": stacks,
    "containers": containers
}))
PY
