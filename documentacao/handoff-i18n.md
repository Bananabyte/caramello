# Handoff — Continuação da Tradução (i18n) do Caramello

## 1. Identidade & Arquitetura Atual
- **Nome do Projeto:** Caramello — *"Your best companel"* (`v1.0.0` empacotado em `caramello_1.0.0_amd64.deb`, rodando em Go puro sem frameworks externos).
- **Ambiente de Desenvolvimento:** `/home/bananabyte/meu-painel` (`debian13-dev`).
- **Regra Crítica de Build (`//go:embed`):** Tudo dentro de `system/ui/` (incluindo `system/ui/i18n/pt-BR.json` e `system/ui/i18n/en-US.json`) é embutido no binário Go. Sempre que alterar qualquer arquivo em `system/ui/`, **é obrigatório recompilar e reiniciar sem usar `pkill -f` no próprio subshell**:
  ```bash
  cd ~/meu-painel && go build -o meu-painel . && sudo killall meu-painel; sudo ./meu-painel
  ```
- **Regra Crítica de Permissão e Hash SHA-256 dos Plugins:**
  - A pasta `plugins/cards/` pertence a `root:root` (`0750`), portanto edições nos arquivos de plugins exigem `sudo`.
  - Sempre que um script `.sh` dentro de `plugins/cards/<id>/scripts/` for modificado, é obrigatório empacotar o `<id>.zip` e reinstalá-lo pelo **Gerenciador de Plugins** da interface para atualizar a assinatura SHA-256 no cofre `/var/lib/meu-painel/integridade.enc` (arquivos `.html`, `.css` e `.js` não exigem re-assinatura de hash, apenas **Ctrl + Shift + R** no navegador para limpar o cache).

## 2. Como o Motor `i18n` Funciona
- **Arquivos do Motor (NÃO alterar `i18n.js`):**
  - `system/ui/i18n/i18n.js` expõe `window.Painel.t(chave, fallback)` e aplica traduções via `[data-i18n]` e `[data-i18n-placeholder]` usando busca direta `dict[chave]`.
  - `system/ui/i18n/pt-BR.json` e `system/ui/i18n/en-US.json` utilizam **chaves planas** na raiz (`"prefixo.chave": "valor"`).
- **Padrão de Tradução por Card (HTML + JS):**
  1. **Textos estáticos no HTML (`<card>.html`):** Adicionar `data-i18n="prefixo.chave"` (envolvendo texto em `<span>` quando houver `<i class="..."></i>` ao lado) e `data-i18n-placeholder="prefixo.chave"` nos inputs.
  2. **Textos dinâmicos no JS (`<card>.js`):** Usar `const tr = (k, fb) => window.Painel?.t?.(k, fb) || fb;` nas strings montadas via JavaScript (badges de status, mensagens vazias, títulos dinâmicos de modais, `confirm()`/`alert()` e opções criadas via JS).
  3. **Restrições Estritas:** Nunca usar `<script>` ou `style="..."` inline (CSP estrito); manter blocos de código curtos e dividir em 3 passos (1: JSONs, 2: HTML, 3: JS + Build) para não truncar no terminal.

## 3. O Que Já Está 100% Traduzido
- **Shell Principal & Modais Globais:** `login.html`, `index.html` (topbar, seções, modais de Layout, Plugins e Segurança/Auditoria), `sidebar.html`, `terminal.html`.
- **Cards 100% Concluídos (Tela Principal, Modais Internos & Strings JS):** `cpu`, `memoria`, `sistema`, `logs`, `discos`, `firewall`, `bancos`, `shares`, `usuarios` (ajustes finos opcionais), `webserver`, `docker`, `virtualbox`, `cron`, `backups`, `assistente-ia` (incluindo resposta da IA no idioma ativo via `PARAM_IDIOMA`).
- **Cards Pendentes (faltando modais internos e strings dinâmicas do `.js`):** `rede`, `maquinas`, `smart`, `ia`.

## 4. Como Conduzir a Nova Sessão
O usuário enviará a captura de tela de **um card por vez** (junto com o `<card>.html` e `<card>.js`). Para cada card enviado:
1. Inspecione o `<card>.html` e `<card>.js` antes de editar (garantindo tags, ícones e quebras de linha exatas);
2. Divida a aplicação em **3 passos curtos**:
   - **Passo 1:** Atualização das chaves planas em `pt-BR.json` e `en-US.json`.
   - **Passo 2:** Atualização de `<card>.html` (com `sudo` e backup temporário).
   - **Passo 3:** Atualização de `<card>.js` + `go build -o meu-painel . && sudo killall meu-painel; sudo ./meu-painel`.
