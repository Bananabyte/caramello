# Checkpoint de Desenvolvimento — Caramello ("Your best companel")

**Data de Atualização:** 15 de Dezembro de 2026  
**Versão Atual:** `v1.1.0-dev` (Base `v1.0.0` em produção como **Caramello**)  
**Status Geral:** Identidade visual **Caramello** aplicada (logos SVG em curvas no login, cabeçalho e favicon), **Modo Foco em Modal** ativo nos ícones da barra lateral, cofre criptográfico **AES-256-GCM + SHA-256** blindando todos os `.sh`, e pacote oficial **`caramello_1.0.0_amd64.deb`** validado em hardware físico (`bbyte-srv02`, Debian 13, Core i5-4570).

---

## 1. Marcos Concluídos Recentes

### A. Identidade Visual & Rebranding (`Caramello — Your best companel`)
* **Assets Vetoriais (`system/ui/img/`):**
  * `favicon.svg`: Mascote geométrico caramelo na aba do navegador.
  * `logo-vertical.svg`: Versão vertical aplicada na tela de login (`system/ui/login.html`).
  * `logo-horizontal.svg`: Versão horizontal aplicada na topbar do painel (`system/ui/index.html`).
* **Whitelist Pública (`config/auth.go`):** Rota `/ui/img/` liberada antes da autenticação para renderização correta dos logos na tela `/login`, mantendo zero inline styles (conformidade total com CSP).
* **Empacotamento Oficial Atualizado (`deploy/`):**
  * Unit `systemd` (`caramello.service`) operando em `/opt/caramello`.
  * Script `deploy/empacotar-deb.sh` gerando `dist/caramello_1.0.0_amd64.deb` (~2,8 MB) com os 4 plugins essenciais (`rede`, `usuarios`, `discos`, `firewall`).
  * Script `deploy/empacotar-plugins.sh` gerando os 15 pacotes `.zip` individuais + `SHA256SUMS.txt`.

### B. Modo Foco em Modal na Barra Lateral (`system/ui/sidebar/`)
* Ao clicar em qualquer ícone de card na barra lateral retrátil, o card salta para o centro da tela (`position: fixed`, largura até `1080px`, outline azul `var(--accent)`) com backdrop escurecido.
* Centralização via `inset: 0; margin: auto;` (sem `transform`), garantindo que modais internos dos cards (ex: *Criar Novo Usuário*, *Nova Regra de Firewall*) abram em tela cheia (`z-index: 2000`) sem cortes.
* Fechamento intuitivo por botão `✕ Fechar`, clique no backdrop, tecla `Esc` ou novo clique no ícone lateral.

### C. Blindagem Criptográfica de Scripts (`system/integridade.go`, `bridge.go`, `plugins.go`)
* **Chave Mestra (`/var/lib/caramello/.chave_integridade`):** 32 bytes aleatórios (`crypto/rand`), permissão `0600`, dono `root:root`.
* **Cofre Autenticado (`/var/lib/caramello/integridade.enc`):** Hashes SHA-256 de todos os `.sh`/`.py` criptografados com **AES-256-GCM**.
* **Timeout Configurável por Plugin:** Suporte ao campo opcional `"timeout_segundos"` (até `300s`) no `manifest.json` para cargas pesadas em CPU (como inferência local no Ollama).

### D. Plugin Assistente IA (`plugins/cards/assistente-ia`)
* Chat embarcado multi-provedor (**Google Gemini `gemini-3-flash-preview`**, **Ollama Local**, **Groq**, **DeepSeek**, **OpenAI**) com base de conhecimento esquemática (`docs/base-conhecimento.md`) e botões para copiar comandos ou enviá-los ao terminal web.

---

## 2. Próximos Passos Planejados

1. **Motor Leve de Internacionalização (`i18n` — `v1.1.0`):**
   * Dicionários JSON (`system/ui/i18n/pt-BR.json` e `en-US.json`) + atributos `data-i18n` e seletor de idioma no cabeçalho/login, mantendo fallback instantâneo em português e aliases bilíngues na API JS (`Painel.runScript` / `initCard`).
2. **Release Oficial no GitHub (`v1.0.0` / `v1.1.0`):**
   * Publicação das notas de lançamento com `caramello_1.0.0_amd64.deb`, os 15 `.zip` de plugins e `SHA256SUMS.txt`.
3. **Modo Multi-Servidor / Cluster (`v1.2.0` — Open Core):**
   * Descoberta passiva na rede local via `mDNS` (`_caramello._tcp`), pareamento por token temporário com *TLS Certificate Pinning*, seletor de servidor no cabeçalho superior (sem barra lateral extra) e modelo de licenciamento comercial/apoiador para recursos multi-nó.
