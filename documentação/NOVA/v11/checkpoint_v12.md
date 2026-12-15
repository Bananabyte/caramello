# Checkpoint do Projeto — Caramello ("Your best companel")

**Data de Atualização:** 15 de Dezembro de 2026  
**Versão Atual:** `v1.0.0` (Produção Single-Server) / `v1.1.0-dev` (Rebranding & Motor `i18n`)

---

## 1. Marco Atual Concluído
* **Rebranding Completo para Caramello:** Identidade visual aplicada na tela de login (`/login`), cabeçalho principal (`index.html`), barra lateral retrátil (`sidebar`) e favicon usando SVGs convertidos em curvas (`system/ui/img/favicon.svg`, `logo-vertical.svg`, `logo-horizontal.svg`).
* **Modo Foco em Modal (`sidebar.css` + `sidebar.js`):** Ao clicar em qualquer ícone da barra lateral, o card expande centralizado sobre a tela (`inset: 0; margin: auto;`, sem `transform` para manter modais internos em tela cheia) com outline azul, backdrop escurecido e fechamento via botão `Fechar`, clique fora ou tecla `Esc`.
* **Empacotamento Debian (`caramello_1.0.0_amd64.deb`):** Gerado e validado em produção no servidor físico `bbyte-srv02` (Debian 13 Trixie, Intel Core i5-4570) com unit `systemd` (`caramello.service`), cofre criptográfico **AES-256-GCM + SHA-256** e 15 pacotes `.zip` de plugins em `dist/plugins-zip/`.
* **Plugin `assistente-ia` Bilíngue (`pt-BR` / `en-US`):** Suporte multi-provedor (Google Gemini `gemini-3-flash-preview`, Ollama local com `num_ctx: 2048` e `timeout_segundos: 120` configurável no `manifest.json`, além de Groq, DeepSeek e OpenAI), base de conhecimento esquemática da interface e resposta dinâmica no idioma selecionado na UI (`PARAM_IDIOMA`), re-assinado no cofre AES-256-GCM.
* **Motor Leve de Internacionalização (`i18n` — `v1.1.0-dev`):**
  * Motor ES Module `system/ui/i18n/i18n.js` + dicionários planos `pt-BR.json` e `en-US.json` (`"prefixo.chave": "valor"`) + rota `/ui/i18n/` liberada no `config/auth.go`.
  * **100% Traduzidos (Tela Principal, Modais Internos & Strings Dinâmicas JS):**
    * Shell & Modais Globais: Tela de Login, Barra Superior, Sidebar, Modais de Layout, Plugins, Segurança/Auditoria e Terminal Web.
    * Cards Nativos: `cpu`, `memoria`, `sistema`, `logs`.
    * Lote 2: `discos`, `firewall`.
    * Lote 3: `bancos`, `shares`, `usuarios`.
    * Lote 4: `webserver`, `docker`, `virtualbox`, `cron`, `backups`, `assistente-ia`.
  * **Parcialmente Traduzidos (Cabeçalho/Tabela Base concluídos; modais internos/JS pendentes):** `rede`, `maquinas`, `smart`, `ia`.

---

## 2. Próximos Passos Imediatos (`v1.1.0`)
1. Finalizar os modais internos e strings dinâmicas dos últimos cards pendentes (`rede`, `maquinas`, `smart`, `ia`) e eventuais ajustes finos no `usuarios`.
2. Reempacotar todos os `.zip` dos plugins traduzidos (`deploy/empacotar-plugins.sh`) para atualizar os hashes SHA-256 no cofre AES-256-GCM.
3. Implementar a flag `--dev` no binário Go (`main.go`, `system/integridade.go`, `system/bridge.go`) para evitar conflitos de posse (`bananabyte` vs. `root`) durante o desenvolvimento com Git.
4. Regerar `caramello_1.1.0_amd64.deb` para distribuição e atualização em produção.

