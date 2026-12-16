#!/usr/bin/env bash
set -euo pipefail

python3 - << 'PY'
import json
import os
import re
import shutil
import subprocess

os.environ["PATH"] = "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:" + os.environ.get("PATH", "")

def run(cmd, user=None):
    try:
        if user:
            cmd = ["su", "-", user, "-s", "/bin/bash", "-c", " ".join(cmd)]
        return subprocess.run(cmd, capture_output=True, text=True, timeout=6)
    except Exception:
        return None

def unit_existe(unit_name):
    res = run(["systemctl", "list-unit-files", f"{unit_name}.service"])
    if res and res.returncode == 0 and f"{unit_name}.service" in (res.stdout or ""):
        return True
    for p in (f"/lib/systemd/system/{unit_name}.service", f"/usr/lib/systemd/system/{unit_name}.service", f"/etc/systemd/system/{unit_name}.service"):
        if os.path.exists(p):
            return True
    return False

# 1. MariaDB / MySQL
maria_inst = (shutil.which("mysqld") is not None) or (shutil.which("mariadbd") is not None) or (shutil.which("mysql") is not None) or unit_existe("mariadb") or unit_existe("mysql")
maria_ativo = False
maria_detalhe = ""
if maria_inst:
    for svc in ("mariadb", "mysql"):
        r = run(["systemctl", "is-active", "--quiet", svc])
        if r and r.returncode == 0:
            maria_ativo = True
            break
    if maria_ativo:
        r_v = run(["mysql", "--version"])
        if r_v and r_v.stdout:
            m = re.search(r"([0-9]+\.[0-9]+\.[0-9]+)", r_v.stdout)
            maria_detalhe = f"v{m.group(1)} • :3306" if m else "Porta :3306"

# 2. PostgreSQL
pg_inst = (shutil.which("psql") is not None) or unit_existe("postgresql")
pg_ativo = False
pg_detalhe = ""
if pg_inst:
    r = run(["systemctl", "is-active", "--quiet", "postgresql"])
    if r and r.returncode == 0:
        pg_ativo = True
        r_v = run(["psql", "--version"])
        if r_v and r_v.stdout:
            m = re.search(r"([0-9]+\.[0-9]+)", r_v.stdout)
            pg_detalhe = f"v{m.group(1)} • :5432" if m else "Porta :5432"

# 3. Redis
redis_inst = (shutil.which("redis-server") is not None) or (shutil.which("redis-cli") is not None) or unit_existe("redis-server") or unit_existe("redis")
redis_ativo = False
redis_detalhe = ""
if redis_inst:
    for svc in ("redis-server", "redis"):
        r = run(["systemctl", "is-active", "--quiet", svc])
        if r and r.returncode == 0:
            redis_ativo = True
            break
    if not redis_ativo:
        r_ping = run(["redis-cli", "ping"])
        if r_ping and r_ping.returncode == 0 and "PONG" in (r_ping.stdout or ""):
            redis_ativo = True

    if redis_ativo:
        r_info = run(["redis-cli", "info", "memory"])
        r_ks = run(["redis-cli", "info", "keyspace"])
        mem_h = ""
        total_keys = 0
        if r_info and r_info.returncode == 0:
            m_mem = re.search(r"used_memory_human:(\S+)", r_info.stdout)
            if m_mem:
                mem_h = m_mem.group(1)
        if r_ks and r_ks.returncode == 0:
            for mk in re.finditer(r"keys=(\d+)", r_ks.stdout):
                total_keys += int(mk.group(1))
        partes = [":6379"]
        if mem_h:
            partes.append(mem_h)
        partes.append(f"{total_keys} chaves")
        redis_detalhe = " • ".join(partes)

bancos = []
IGNORAR_MARIA = {"information_schema", "performance_schema", "mysql", "sys"}
IGNORAR_PG = {"postgres", "template0", "template1"}

if maria_ativo and shutil.which("mysql"):
    sql = "SELECT table_schema, ROUND(SUM(data_length + index_length) / 1024 / 1024, 2) FROM information_schema.tables GROUP BY table_schema;"
    r_sizes = run(["mysql", "-N", "-B", "-e", sql])
    tamanhos = {}
    if r_sizes and r_sizes.returncode == 0:
        for linha in r_sizes.stdout.splitlines():
            cols = linha.split("\t")
            if len(cols) == 2:
                tamanhos[cols[0]] = f"{cols[1]} MB"

    r_dbs = run(["mysql", "-N", "-B", "-e", "SHOW DATABASES;"])
    if r_dbs and r_dbs.returncode == 0:
        for db in r_dbs.stdout.splitlines():
            db = db.strip()
            if db and db not in IGNORAR_MARIA:
                bancos.append({
                    "motor": "mariadb",
                    "nome": db,
                    "tamanho": tamanhos.get(db, "0.00 MB")
                })

if pg_ativo and shutil.which("psql"):
    q = "SELECT datname, pg_size_pretty(pg_database_size(datname)) FROM pg_database WHERE datistemplate = false;"
    r_pg = subprocess.run(
        ["su", "-", "postgres", "-c", f'psql -t -A -F "\t" -c "{q}"'],
        capture_output=True,
        text=True,
        timeout=6
    )
    if r_pg.returncode == 0:
        for linha in r_pg.stdout.splitlines():
            cols = linha.split("\t")
            if len(cols) == 2:
                db = cols[0].strip()
                if db and db not in IGNORAR_PG:
                    bancos.append({
                        "motor": "postgres",
                        "nome": db,
                        "tamanho": cols[1].strip()
                    })

print(json.dumps({
    "mariadb": {"instalado": maria_inst, "ativo": maria_ativo, "detalhe": maria_detalhe},
    "postgres": {"instalado": pg_inst, "ativo": pg_ativo, "detalhe": pg_detalhe},
    "redis": {"instalado": redis_inst, "ativo": redis_ativo, "detalhe": redis_detalhe},
    "bancos": bancos
}))
PY
