# Checkpoint do Projeto — Caramello ("Your best companel")

**Data de Atualização:** 16 de Dezembro de 2026  
**Versão Atual:** `v1.1.0` (Internacionalização Completa, UI Responsiva & Rebranding)  
**Repositório Oficial:** `https://github.com`

---

## 1. Marcos Concluídos (`v1.0.0` → `v1.1.0`)

### A. Internacionalização Completa (`pt-BR` & `en-US`)
* **Motor ES Module (`system/ui/i18n/i18n.js`):** Tradução instantânea sem dependências externas via `[data-i18n]`, `[data-i18n-placeholder]` e `[data-i18n-title]`, com detecção automática do idioma do navegador, persistência em `localStorage` e helper `window.Painel.t(chave, fallback)`.
* **Dicionários Planos (`system/ui/i18n/pt-BR.json` & `en-US.json`):** Cobertura de 100% da interface — tela de login, barra superior, sidebar, modais globais, 4 cards nativos (`cpu`, `memoria`, `sistema`, `logs`), 15 plugins externos (modais internos, confirmações dinâmicas e tooltips) e o `assistente-ia` respondendo no idioma ativo via `PARAM_IDIOMA`.

### B. Identidade Visual, Layout Responsivo & Sidebar Compacta
* **Assets Vetoriais (`system/ui/img/`):** `favicon.svg`, `logo-vertical.svg` (login), `logo-horizontal.svg` (topbar com `40px` de altura) e `logo-menu.svg` (sidebar expandida com `21px` de altura).
* **Cabeçalho & Login Alinhados:** Seletor de idioma fixado no canto superior direito da tela `/login` e à direita do botão *Sair* (`margin-left: 14px`) na topbar principal (`height: 34px`).
* **Grid Responsivo na Seção Infraestrutura & Serviços:** Exibição de todos os cards ativos organizados em **4 colunas** até `1920px` (Full HD), **6 colunas** de `1921px` a `2560px` (2K) e **8 colunas** acima de `2560px` (4K).
* **Sidebar Retrátil Compacta & Modo Foco:** Largura recolhida em `44px` (expandida em `240px`), ícones imóveis na horizontal, espaçamento vertical compacto (`31px` por item, `0px` de gap) e expansão centralizada em modal (`inset: 0; margin: auto;`).

### C. Segurança Criptográfica & Empacotamento Debian (`v1.1.0`)
* **Cofre AES-256-GCM + SHA-256 (`system/integridade.go`):** Assinatura e verificação criptográfica de todos os scripts `.sh`/`.py` com posse `root:root` (`0750`).
* **Pacotes `v1.1.0`:** Scripts `deploy/empacotar-plugins.sh` (15 `.zip` `v1.1.0` + `SHA256SUMS.txt` em `dist/plugins-zip/`) e `deploy/empacotar-deb.sh` (`dist/caramello_1.1.0_amd64.deb` + unit `systemd`).

---

## 2. Próximos Passos Planejados

1. **Flag `--dev` no Binário Go (`v1.1.x`):** Modo de desenvolvimento no `main.go`, `system/integridade.go` e `system/bridge.go` para testes locais entre `bananabyte` e `root`.
2. **Release `v1.1.0` no GitHub:** Publicação do `caramello_1.1.0_amd64.deb`, dos 15 `.zip` de plugins e do `SHA256SUMS.txt`.
3. **Modo Multi-Servidor / Cluster (`v1.2.0` — Open Core):** Descoberta passiva na LAN via `mDNS` (`_caramello._tcp`), pareamento Zero-Trust com token temporário e *TLS Certificate Pinning*, seletor de nós no cabeçalho superior e proxy reverso HTTPS autenticado.
