#!/usr/bin/env bash
set -euo pipefail

ROTINA_NOME="${PARAM_ROTINA_NOME:-}"
if [[ ! "$ROTINA_NOME" =~ ^[a-z0-9][a-z0-9-]{0,39}$ ]]; then
  echo "Nome de rotina inválido." >&2
  exit 1
fi

CFG_FILE="/etc/meu-painel/backups/${ROTINA_NOME}.json"
if [[ ! -f "$CFG_FILE" ]]; then
  echo "Rotina '$ROTINA_NOME' não encontrada." >&2
  exit 1
fi

python3 - "$CFG_FILE" << 'PY'
import datetime
import json
import os
import shutil
import subprocess
import sys
import tempfile

cfg_path = sys.argv[1]
with open(cfg_path, "r", encoding="utf-8") as f:
    cfg = json.load(f)

nome = cfg["nome"]
destino = cfg.get("destino", "/var/backups/meu-painel")
caminhos = cfg.get("caminhos", [])
mysql = bool(cfg.get("mysql", False))
postgresql = bool(cfg.get("postgresql", False))
rclone_remote = str(cfg.get("rclone_remote", "")).strip()
rclone_pasta = str(cfg.get("rclone_pasta", "Backup_Servidor")).strip()
retencao = int(cfg.get("retencao", 7))

os.makedirs(destino, exist_ok=True)
timestamp = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
arquivo_saida = os.path.join(destino, f"{nome}_{timestamp}.tar.gz")

print(f"Iniciando backup '{nome}' -> {arquivo_saida}")

with tempfile.TemporaryDirectory(prefix="mp_bkp_") as tmpdir:
    itens_tar = []

    if mysql and shutil.which("mysqldump"):
        dump_sql = os.path.join(tmpdir, "mariadb_mysql_all.sql")
        print("Exportando bancos MariaDB/MySQL...")
        with open(dump_sql, "w", encoding="utf-8") as out:
            r = subprocess.run(["mysqldump", "--all-databases", "--single-transaction"], stdout=out, stderr=subprocess.PIPE, text=True)
        if r.returncode == 0 and os.path.getsize(dump_sql) > 0:
            itens_tar.extend(["-C", tmpdir, "mariadb_mysql_all.sql"])
        else:
            print(f"Aviso mysqldump: {r.stderr.strip()}")

    if postgresql and shutil.which("pg_dumpall"):
        dump_pg = os.path.join(tmpdir, "postgresql_all.sql")
        print("Exportando bancos PostgreSQL...")
        with open(dump_pg, "w", encoding="utf-8") as out:
            r = subprocess.run(["su", "-", "postgres", "-c", "pg_dumpall"], stdout=out, stderr=subprocess.PIPE, text=True)
        if r.returncode == 0 and os.path.getsize(dump_pg) > 0:
            itens_tar.extend(["-C", tmpdir, "postgresql_all.sql"])
        else:
            print(f"Aviso pg_dumpall: {r.stderr.strip()}")

    validos = []
    for c in caminhos:
        if os.path.exists(c):
            validos.append(c)
        else:
            print(f"Aviso: caminho não encontrado e ignorado -> {c}")

    if not itens_tar and not validos:
        sys.stderr.write("Nenhum arquivo válido ou banco encontrado para compactar.\n")
        sys.exit(1)

    cmd_tar = ["tar", "-czf", arquivo_saida] + itens_tar + validos
    r_tar = subprocess.run(cmd_tar, capture_output=True, text=True)
    if r_tar.returncode != 0 and not os.path.exists(arquivo_saida):
        sys.stderr.write(f"Erro no tar: {r_tar.stderr}\n")
        sys.exit(1)

tam_mb = os.path.getsize(arquivo_saida) / (1024 * 1024)
print(f"Arquivo local gerado com sucesso! Tamanho: {tam_mb:.2f} MB")

if rclone_remote:
    rclone_bin = shutil.which("rclone")
    if not rclone_bin:
        print("Aviso: rclone não instalado, cópia na nuvem ignorada.")
    else:
        destino_nuvem = f"{rclone_remote}:{rclone_pasta}" if rclone_pasta else f"{rclone_remote}:"
        print(f"Enviando cópia para nuvem ({destino_nuvem})...")
        r_rc = subprocess.run(
            [rclone_bin, "copy", arquivo_saida, destino_nuvem, "--drive-chunk-size", "64M", "--timeout", "1m", "--contimeout", "30s"],
            capture_output=True,
            text=True
        )
        if r_rc.returncode == 0:
            print("Envio para nuvem concluído com sucesso!")
        else:
            print(f"Erro no envio rclone: {r_rc.stderr.strip()}")

prefixo = f"{nome}_"
existentes = sorted(
    [os.path.join(destino, fn) for fn in os.listdir(destino) if fn.startswith(prefixo) and fn.endswith(".tar.gz")],
    key=os.path.getmtime,
    reverse=True
)
for antigo in existentes[retencao:]:
    try:
        os.remove(antigo)
        print(f"Retenção local: removido backup antigo {os.path.basename(antigo)}")
    except Exception:
        pass
PY
