# Handoff — Continuação da Tradução (i18n) do Caramello

## 1. Identidade & Arquitetura Atual
- **Nome do Projeto:** Caramello — *"Your best companel"* (`v1.0.0` empacotado em `caramello_1.0.0_amd64.deb`, rodando em Go puro sem frameworks externos).
- **Ambiente de Desenvolvimento:** `/home/bananabyte/meu-painel` (`debian13-dev`).
- **Regra Crítica de Build (`//go:embed`):** Tudo dentro de `system/ui/` (incluindo `system/ui/i18n/pt-BR.json` e `system/ui/i18n/en-US.json`) é embutido no binário Go. Sempre que alterar qualquer arquivo em `system/ui/`, **é obrigatório recompilar**:
  ```bash
  cd ~/meu-painel && go build -o meu-painel . && sudo pkill -f "./meu-painel" || true && sudo ./meu-painel
  ```
- **Regra Crítica de Permissão dos Plugins:** Os scripts `.sh` dentro de `plugins/cards/*/scripts/` exigem dono `root:root` e permissão `0750` para o cofre AES-256-GCM permitir execução:
  ```bash
  sudo chown -R root:root ~/meu-painel/plugins/cards && sudo chmod -R 0750 ~/meu-painel/plugins/cards/*/scripts/*.sh
  ```

## 2. Como o Motor `i18n` Funciona
- **Arquivos do Motor:**
  - `system/ui/i18n/i18n.js` (expõe `window.Painel.t(chave, fallback)` e aplica traduções via `[data-i18n]` e `[data-i18n-placeholder]`).
  - `system/ui/i18n/pt-BR.json` e `system/ui/i18n/en-US.json`.
- **Padrão de Tradução por Card (HTML + JS):**
  1. **Textos estáticos no HTML (`<card>.html`):** Adicionar `data-i18n="prefixo.chave"` (para `textContent`, preservando `<i>` interno) e `data-i18n-placeholder="prefixo.chave"` (para inputs).
  2. **Textos dinâmicos no JS (`<card>.js`):** Usar `const tr = (k, fb) => window.Painel?.t?.(k, fb) || fb;` nas strings montadas via JavaScript (badges de status, mensagens vazias, títulos dinâmicos de modais e opções criadas via JS).
  3. **Restrições Estritas:** Nunca usar `<script>` ou `style="..."` inline (CSP estrito); manter blocos de código curtos para não cortar no terminal.

## 3. O Que Já Está 100% Traduzido
- **Shell Principal & Modais Globais:** `login.html`, `index.html` (topbar, seções, modais de Layout, Plugins e Segurança/Auditoria), `sidebar.html`, `terminal.html`.
- **Cards Concluídos:** `cpu`, `memoria`, `sistema`, `logs`, `discos` e `firewall` (incluindo modais internos).
- **Cards com Cabeçalho/Tabela Base Traduzidos (faltando modais internos e strings dinâmicas do `.js`):** `rede`, `maquinas`, `bancos`, `shares`, `smart`, `usuarios`.
- **Cards Pendentes:** `webserver`, `docker`, `virtualbox`, `cron`, `backups`, `ia`, `assistente-ia`.

## 4. Como Conduzir a Nova Sessão
O usuário enviará a captura de tela de **um card por vez** (e de seus modais internos). Para cada card enviado:
1. Inspecione rapidamente o `<card>.html` e as strings do `<card>.js` se necessário;
2. Gere dois blocos curtos (Parte 1: atualização de `pt-BR.json` e `en-US.json`; Parte 2: atualização de `<card>.html` e `<card>.js` + `go build` e reinício do `./meu-painel`).
