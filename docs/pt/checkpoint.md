# Checkpoint do Projeto — Caramello ("Your best companel")

**Data de Atualização:** 17 de Dezembro de 2026  
**Versão Atual:** `v1.1.0` (Internacionalização Completa, UI Responsiva & Rebranding) + Correções de Auditoria SAST/SCA (`v1.1.x`)  
**Repositório Oficial:** `https://github.com/BananaByte/caramello`

---

## 1. Marcos Concluídos (`v1.0.0` → `v1.1.0` + `v1.1.x`)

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

### D. Auditoria de Segurança SAST/SCA & Cofre de Segredos (`v1.1.x`)
* **GitHub CodeQL (SAST) & Dependabot (SCA):** Ativados no repositório `BananaByte/caramello`.
  * Primeira varredura: **11 alertas abertos** (2 Critical, 9 High).
  * Mitigados e fechados: **7 alertas** em `system/bridge.go` e `system/integridade.go` (command injection e path injection), incluindo normalização de caminho absoluto (`filepath.Abs`) em ambos os lados da validação.
  * Fechado adicional: **1 alerta High** em `plugins/cards/assistente-ia/assistente-ia.js` (clear-text storage) após mover a API Key para o cofre AES-256-GCM.
* **API Key do Assistente IA movida para o Cofre AES-256-GCM:**
  * `system/integridade.go`: adicionado `Segredos map[string]string` ao cofre criptografado + `SalvarSegredoCofre` / `LerSegredoCofre`.
  * `config/config.go`: adicionado `ConfigIA` (`provedor`, `endpoint`, `modelo`) e migração automática para `config.json` antigos.
  * `system/server.go`: adicionados `GET /api/ia/config` (nunca retorna a chave, apenas `tem_apikey`) e `POST /api/ia/config` (salva a chave no cofre).
  * `system/bridge.go`: injeta `PARAM_APIKEY` do cofre para `assistente-ia/perguntar.sh` e mascara como `APIKEY=***` no log de auditoria.
  * `plugins/cards/assistente-ia/assistente-ia.js`: não guarda mais a API Key no `localStorage`; a configuração é carregada e salva via backend.
* **Riscos aceitos por design (Terminal Web):** os 3 alertas restantes do CodeQL em `system/terminal/terminal.go` (#2 Critical e #9/#10 High) foram marcados como **Won't fix** documentado no GitHub. Justificativa: o Terminal Web é um shell PTY administrativo autenticado, restrito ao perfil RBAC `admin`, condicionado à flag `TerminalHabilitado` nas Políticas de Defesa, protegido por CSRF, allowlist de IPs, TLS e timeout por comando, com toda execução registrada na auditoria (`CAT=TERMINAL`, `ACAO=EXEC`). Executar comandos arbitrários é a funcionalidade por design do terminal.
* **Achados operacionais:**
  * Chave API antiga do Gemini exposta em `/var/log/meu-painel-audit.log` foi revogada no Google AI Studio.
  * VirtualBox dentro da VM Debian reporta `VERR_VMX_NO_VMX`: virtualização aninhada não exposta pelo hipervisor do host (`/proc/cpuinfo` sem `vmx`/`svm`), não é defeito do painel.

---

## 2. Próximos Passos Planejados

1. **Release `v1.1.0` no GitHub:** Publicação do `caramello_1.1.0_amd64.deb`, dos 15 `.zip` de plugins e do `SHA256SUMS.txt`.
2. **Alertas Restantes do CodeQL (Terminal Web):** Decidir entre "Won't fix" documentado (terminal root autenticado por design) ou allowlist/sandbox para `cwd` e comandos (`system/terminal/terminal.go`).
3. **Flag `--dev` no Binário Go (`v1.1.x`):** Modo de desenvolvimento no `main.go`, `system/integridade.go` e `system/bridge.go` para testes locais entre `bananabyte` e `root`.
4. **Modo Multi-Servidor / Cluster (`v1.2.0` — Open Core):** Descoberta passiva na LAN via `mDNS` (`_caramello._tcp`), pareamento Zero-Trust com token temporário e *TLS Certificate Pinning*, seletor de nós no cabeçalho superior e proxy reverso HTTPS autenticado.

---

## Atualização `v1.1.1` — Agente Multi-Servidor (`fleet-agent`) & Arquitetura Hub

* **Plugin `fleet-agent` (`v1.1.1`):** Criado e validado em desenvolvimento (`debian13-dev`) e produção (`bbyte-srv02`). Permite ativar/desativar o anúncio passivo na LAN via `mDNS` (`_caramello._tcp` via `avahi-daemon`), exibe o fingerprint SHA-256 do certificado TLS do nó e gera tokens temporários de pareamento (5 minutos) armazenados com hash SHA-256 em `/etc/caramello/fleet-agent.json`.
* **Inventário Atualizado:** **20 cards totais** (4 nativos + 16 plugins externos empacotáveis via `.zip`).
* **Padrão de Código:** Todo código novo (variáveis, funções, scripts e arquivos internos) passa a ser escrito em **inglês**, mantendo a interface bilíngue (`pt-BR` / `en-US`).
* **Separação Arquitetural (Hub & Spoke):** O gerenciamento centralizado de múltiplos servidores será construído em um repositório separado (**`caramello-hub`**), mantendo o **Caramello** enxuto (`~2,8 MB`).

### Integração Zero-Trust com `Caramello Hub` (`v1.1.2-dev`)
* **Endpoint `POST /api/fleet/pair` (`system/fleet_pair.go`):** Valida tokens temporários de 5 minutos gerados pelo `fleet-agent` via `subtle.ConstantTimeCompare`, emite uma `cluster_key` exclusiva por Hub, armazena apenas hashes SHA-256 em `/etc/caramello/fleet-agent.json` (`0600`) e invalida o token imediatamente após o uso.
* **Telemetria Passiva (`fleet-agent/scripts/telemetry.sh`):** Adicionado script de leitura rápida (`/proc/loadavg`, `/proc/meminfo`, `/proc/uptime` e uso de disco `/`) executado via ponte autenticada para alimentar os indicadores em tempo real do **Caramello Hub**.
