# Checkpoint do Projeto — Meu Painel / Caramello (v1.0.0)

**Data de Atualização:** 15 de Dezembro de 2026
**Status Geral:** v1.0.0 Validada em Produção (Bare-Metal) | Rebranding para **Caramello** & Fase 5 (v1.1.0) em Andamento

---

## 1. Resumo das Entregas Concluídas

### Núcleo & Segurança (Fases 1 e 2)
* **Servidor HTTPS Nativo (Go 1.26):** TLS autoassinado automático em `/etc/ssl/meu-painel/`, headers CSP estritos (`script-src 'self'`, sem estilos/scripts inline), proteção CSRF via token em header e cookies `HttpOnly; Secure; SameSite=Strict`.
* **Autenticação & RBAC:** Perfis `admin`, `operador` e `leitor`, bloqueio automático por tentativas falhas e log imutável de auditoria em `/var/log/meu-painel-audit.log`.
* **Cofre Criptográfico de Integridade (`system/integridade.go`):**
  * Chave mestra de 256 bits gerada automaticamente em `/var/lib/meu-painel/.chave_integridade` (`0600`, `root:root`).
  * Manifesto criptografado e autenticado via **AES-256-GCM** em `/var/lib/meu-painel/integridade.enc` (`0600`, `root:root`).
  * Validação obrigatória de hash **SHA-256**, dono `root` (`UID 0`) e permissão `0750` antes de cada execução de script `.sh` em `system/bridge.go`.
  * Suporte a `timeout_segundos` configurável por plugin no `manifest.json` (até 300s, mantendo padrão de 30s).

### Cards Nativos, Plugins & UI (Fases 3 e 3.5)
* **Cards Nativos Embutidos (`home/cards/`):** `cpu`, `memoria`, `sistema` e `logs` (com streaming SSE, filtro de prioridade, pausa, limpeza e exportação direta em `.txt`).
* **Modo Foco em Modal (`system/ui/sidebar/sidebar.css` e `sidebar.js`):**
  * Ao clicar em qualquer ícone de card na barra lateral esquerda, o card original salta suavemente para o centro da tela (`position: fixed`, largura até `1080px`, altura até `88vh`) com destaque **outline azul (`2px solid var(--accent)`)**, fundo escurecido (`backdrop-filter: blur(3px)`) e botão `✕ Fechar (Esc)` no canto superior direito, preservando todos os gráficos e streams ao vivo.
  * Fechamento via botão `Fechar`, clique no backdrop, tecla `Esc` ou alternância no ícone da sidebar.
* **Plugins Externos (`plugins/cards/`):**
  * **Essenciais (embutidos no `.deb`):** `rede`, `usuarios`, `discos` (v2 com gestão de `/etc/fstab` via UUID, SWAP e travas de partições de sistema) e `firewall`.
  * **Avulsos (distribuídos via `.zip`):** `webserver` (v4), `bancos`, `shares`, `maquinas`, `virtualbox`, `docker`, `smart`, `cron`, `backups`, `ia` e `assistente-ia` (`v1.0.5` com base esquemática da interface, suporte a `gemini-3-flash-preview` e otimização CPU para Ollama local).

### Empacotamento & Implantação em Produção (Fase 4 — Concluída)
* **Unit `systemd` (`deploy/meu-painel.service`):** Serviço ativo no boot (`Restart=always`), rodando a partir de `/opt/meu-painel`.
* **Pacote `.deb` (`deploy/empacotar-deb.sh`):** Gera `dist/meu-painel_1.0.0_amd64.deb` (~2,8 MB) contendo o binário Go estático, unit `systemd` e os 4 plugins essenciais.
* **Empacotador de Plugins (`deploy/empacotar-plugins.sh`):** Gera os pacotes `.zip` individuais em `dist/plugins-zip/` acompanhados de `SHA256SUMS.txt`.
* **Validação Bare-Metal (`bbyte-srv02`):** Instalado via `apt install` em servidor físico Debian 13 (Trixie, Intel Core i5-4570, 20 GB RAM, Ollama), operando na porta `8080` com acesso restrito à sub-rede local `192.168.1.0/24` via UFW.

---

## 2. Regras de Ouro Consolidadas
1. **Estrutura HTML de Cards:** Todo card (nativo ou plugin) deve iniciar com `<article class="card card-<id>">` como elemento raiz.
2. **CSP Estrito:** Nunca usar atributos `style="..."` inline nem eventos `onclick="..."` no HTML; modais de plugins devem usar posicionamento isolado no `.css` próprio (`z-index: 9999`, acima do modo foco `1050`).
3. **Scripts Shell (`.sh`):** Sempre iniciar com `set -euo pipefail` e exportar `PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"`. Ler parâmetros exclusivamente via `PARAM_<CHAVE>`.
4. **Whitelist de Scripts:** Todo `.sh` chamado pelo frontend deve constar no array `"scripts"` do `manifest.json`.
5. **Recompilação para UI e Cards Nativos:** Alterações em `system/ui/` e `home/cards/` exigem `go build` pois são embutidas via `//go:embed`.

---

## 3. Próximos Passos — Rebranding & Fase 5 (`v1.1.0`)
1. **Rebranding Oficial para `Caramello` (*"Your best companel"*):**
   * Substituição de marca, títulos, logotipo SVG, mensagens do `assistente-ia`, unit `systemd` (`caramello.service`) e empacotamento `.deb` (`caramello_1.0.0_amd64.deb`).
2. **Internacionalização (`i18n`):**
   * Motor leve de tradução no frontend (`system/ui/i18n.js`) com dicionários `pt-BR.json` e `en-US.json`, atributo `data-i18n` e aliases bilíngues na API JS (`Painel.runScript` / `initCard`).
3. **Etapa Futura (`v1.2.0` — Open Core):**
   * Modo Multi-Servidor / Cluster (`mDNS` + Pareamento TLS Pinning + Seletor de Nós no cabeçalho) sob modelo de licenciamento comercial/apoiador.
