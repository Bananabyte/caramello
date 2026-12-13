# Checkpoint Técnico & Lições Aprendidas — Meu Painel v1.0.0

## Estado Atual (Dezembro 2026)
- **Núcleo Go + UI Web:** Estável e operacional em Debian 13 (Trixie).
- **Plugins criados e validados:** `docker` (v8), `cron` (v2), `ia` (v3), `backups` (v3), `smart` (v4), `shares` (v4) e `rede` (v3).

## Regras de Ouro & Lições Aprendidas

1. **Transporte Seguro de Payloads Complexos (`Base64`):**
   - Comandos shell, expressões cron, arquivos YAML (`docker-compose.yml`) e senhas Wi-Fi/Samba contêm caracteres especiais (`$`, `;`, `|`, quebras de linha, espaços) que podem ser bloqueados ou alterados na passagem de variáveis `PARAM_*`.
   - **Padrão adotado:** Codificar em Base64 no JavaScript (`TextEncoder` + `btoa`) e decodificar dentro de blocos `python3` nos scripts `.sh`.

2. **Terminal Web Não-Interativo:**
   - O Terminal Web executa comandos em lote sem suporte a prompts interativos (`[Y/n]`, `debconf`).
   - **Padrão adotado:** Sempre prefixar instalações Debian/Ubuntu com `DEBIAN_FRONTEND=noninteractive apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y <pacote>` (ou `--noconfirm` no Arch / `-y` no DNF).

3. **Detecção Real de Serviços e Interfaces no Debian:**
   - **Docker:** Validar diretamente com `docker ps -a` em vez de depender exclusivamente de `docker info`.
   - **S.M.A.R.T.:** No Debian 13, `smartd.service` é um unit linkado a `smartmontools.service`; verificar ambos e habilitar `smartmontools`.
   - **Rede (`enp0s3` / servidores):** Interfaces configuradas via `/etc/network/interfaces` aparecem como `unmanaged` no `nmcli`. Sempre cruzar `nmcli device` com `ip link show up` e `ip -4 addr show`, além de proteger a interface identificada por `ip route get <HOST_ACESSO>` contra desativação acidental.

4. **Expressões Regulares em Python 3.13:**
   - Em classes de caracteres regex (`[...]`), o hífen `-` deve ficar sempre na última posição (ex: `[a-zA-Z0-9._,\s-]`) para evitar `re.PatternError: bad character range`.

5. **Padronização Visual dos Cards:**
   - Cabeçalho contém apenas o título/ícone à esquerda e o botão de atualizar (`🔄`) à direita.
   - Botões de ação primários/secundários ficam alinhados no canto inferior direito do card usando `display: flex; flex-direction: column; flex: 1` no `.card-body` e `margin-top: auto` no rodapé do card.
   - Tabelas densas usam células de 2 linhas: informação principal em destaque na linha superior e metadados/caminhos na linha inferior (`0.68rem`, `var(--text-muted)`, `opacity: 0.85`).
