# Checkpoint do Projeto — Meu Painel (v1.0.0)

**Data de Atualização:** 14 de Dezembro de 2026
**Status Geral:** v1.0.0 Concluída e Validada em Produção (Bare-Metal) | Fase 5 (v1.1.0) Planejada

---

## 1. Resumo das Entregas Concluídas

### Núcleo & Segurança (Fases 1 e 2)
* **Servidor HTTPS Nativo (Go 1.26):** TLS autoassinado automático em `/etc/ssl/meu-painel/`, headers CSP estritos (`script-src 'self'`, sem estilos/scripts inline), proteção CSRF via token em header e cookies `HttpOnly; Secure; SameSite=Strict`.
* **Autenticação & RBAC:** Perfis `admin`, `operador` e `leitor`, bloqueio automático por tentativas falhas e log imutável de auditoria em `/var/log/meu-painel-audit.log`.
* **Cofre Criptográfico de Integridade (`system/integridade.go`):**
  * Chave mestra de 256 bits gerada automaticamente em `/var/lib/meu-painel/.chave_integridade` (`0600`, `root:root`).
  * Manifesto criptografado e autenticado via **AES-256-GCM** em `/var/lib/meu-painel/integridade.enc` (`0600`, `root:root`).
  * Validação obrigatória de hash **SHA-256**, dono `root` (`UID 0`) e permissão `0750` antes de cada execução de script `.sh` em `system/bridge.go`.
  * Ambiente de execução limpo (`PATH` seguro + variáveis prefixadas com `PARAM_*`, bloqueando `LD_PRELOAD` e metacaracteres).

### Cards Nativos & Plugins Validados (Fases 3 e 3.5)
* **Cards Nativos Embutidos (`home/cards/`):** `cpu`, `memoria`, `sistema` e `logs` (com streaming SSE, filtro de prioridade, pausa, limpeza e exportação direta em `.txt`).
* **Plugins Externos (`plugins/cards/`):**
  * **Essenciais (embutidos no `.deb`):** `rede`, `usuarios`, `discos` (v2 com gestão de `/etc/fstab` via UUID, SWAP e travas de partições de sistema) e `firewall`.
  * **Avulsos (distribuídos via `.zip`):** `webserver` (v4 com suporte a Nginx, Apache2, OpenLiteSpeed e Lighttpd, preservação SSL e `PATH` completo), `bancos`, `shares`, `maquinas`, `virtualbox`, `docker`, `smart`, `cron`, `backups` e `ia`.

### Empacotamento & Implantação em Produção (Fase 4 — Concluída)
* **Unit `systemd` (`deploy/meu-painel.service`):** Serviço ativo no boot (`Restart=always`), rodando a partir de `/opt/meu-painel`.
* **Pacote `.deb` (`deploy/empacotar-deb.sh`):** Gera `dist/meu-painel_1.0.0_amd64.deb` (~2,8 MB) contendo o binário Go estático, unit `systemd` e os 4 plugins essenciais.
* **Empacotador de Plugins (`deploy/empacotar-plugins.sh`):** Gera os pacotes `.zip` individuais em `dist/plugins-zip/` acompanhados de `SHA256SUMS.txt`.
* **Validação Bare-Metal (`bbyte-srv02`):** Instalado via `apt install` em servidor físico Debian 13 (Trixie, Intel Core i5-4570, 20 GB RAM, Ollama), operando na porta `8080` com acesso restrito à sub-rede local `192.168.1.0/24` via UFW.

---

## 2. Regras de Ouro Consolidadas
1. **Estrutura HTML de Cards:** Todo card (nativo ou plugin) deve iniciar com `<article class="card card-<id>">` como elemento raiz.
2. **CSP Estrito:** Nunca usar atributos `style="..."` inline nem eventos `onclick="..."` no HTML; modais de plugins devem usar posicionamento isolado no `.css` próprio.
3. **Scripts Shell (`.sh`):** Sempre iniciar com `set -euo pipefail` e exportar `PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"`. Ler parâmetros exclusivamente via `PARAM_<CHAVE>`.
4. **Whitelist de Scripts:** Todo `.sh` chamado pelo frontend deve constar no array `"scripts"` do `manifest.json`.
5. **Recompilação para Cards Nativos:** Alterações em `home/cards/` exigem `go build -o meu-painel .` pois são embutidas via `//go:embed`.

---

## 3. Próximos Passos — Planejamento Fase 5 (v1.1.0)
* **Internacionalização (`i18n`):** Implementar motor leve de tradução no frontend (`system/ui/i18n.js`) com dicionários `pt-BR.json` e `en-US.json`, atributo `data-i18n` e aliases bilíngues na API JS (`Painel.runScript` / `initCard`) para contribuições internacionais sem alterar a lógica interna.
* **Plugin `assistente-ia`:** Card de chat integrado para suporte a comandos Linux/Debian diretamente no painel, com suporte multi-provedor (**Ollama local** em `127.0.0.1:11434`, **Google Gemini API** via AI Studio gratuito e endpoints compatíveis **OpenAI / DeepSeek / Groq**) e botão para copiar ou enviar comandos direto ao terminal (`Painel.abrirTerminalComComando`).
