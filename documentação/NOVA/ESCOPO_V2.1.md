# Meu Painel — Escopo e Arquitetura do Projeto (v1.0.0)

> **Status:** Fase 1 e Fase 2 Concluídas (`cpu`, `memoria`, `sistema` com modal Gerenciar, e `logs` SSE) — Iniciando Fase 3 (Plugins Administrativos `.zip`).
> **Premissa Absoluta:** Código Limpo e Modularidade Extrema. Zero HTML ou CSS gerado dentro do JavaScript. Cada card possui seu próprio HTML, CSS, JS e Manifesto isolados.
> **Requisito de Execução:** O binário **deve** ser executado como `root` (ou com regras de sudoers específicas) para gerenciar infraestrutura, discos, serviços e identidades.

---

## 1. Visão Geral

**Meu Painel** é uma alternativa leve, extensível e modular ao Cockpit do Linux. Foco em não intrusividade: binário único em Go, frontend base embutido, removível por `rm`, com suporte a personalização de layout e instalação de novos cards via plugins `.zip` sem necessidade de compilador Go no servidor.

### Objetivos Principais
- **Leveza máxima**: binário único em Go, sem dependências de runtime.
- **Modularidade Vertical (Vertical Slice)**: cada card concentra seu próprio `manifest.json`, `.html`, `.css`, `.js` e scripts/backend isolados. Fim do `global.css` monolítico.
- **Dashboard Customizável**: o usuário escolhe quais cards exibir e em qual ordem na tela principal (salvo em `config.json`).
- **Sistema de Plugins Plug-and-Play**: reconhecimento automático de cards pelo `manifest.json` e instalador de plugins `.zip` via interface web sem precisar recompilar Go.
- **Segurança Estado da Arte**: HTTPS nativo, autenticação bcrypt/PAM, tokens CSRF, CSP estrita, proteção contra Command Injection e Zip Slip desde o dia 1.
- **Código Limpo**: injeção zero de HTML/CSS no JS. Uso exclusivo de `<template>`, `<progress>` nativo e classes CSS.

---

## 2. Stack Tecnológica

| Camada | Escolha | Papel na Arquitetura |
|---|---|---|
| **Backend Núcleo** | Go 1.22+ (`net/http`, `embed`, `crypto`) | Servidor HTTPS, Autenticação, Cache TTL, Ponte de Sistema segura e Gerenciador de Plugins |
| **Frontend Base** | HTML5 + CSS3 + JS Puro (ES Modules) | Carregador dinâmico de layout, Sidebar retrátil, Terminal Web (timeout 15m) e Modais de Perfil/Layout/Plugins |
| **Cards Nativos (Core)** | Go + HTML/CSS/JS isolados | Métricas e administração essencial (`cpu`, `memoria`, `sistema`, `logs`) |
| **Cards Plugins (`.zip`)** | `manifest.json` + HTML/CSS/JS + Shell (`.sh`) | Módulos administrativos (Discos, Bancos, WebServers, Firewall, Samba/NFS, Identidades, Rede, Máquinas) |
| **Ícones** | FontAwesome Free (local, embutido) | Ícones sem dependência de internet/CDN |
| **Comunicação** | HTTP REST + JSON + SSE | APIs autenticadas e streaming de logs/terminal |

---

## 3. Arquitetura de Segurança (5 Camadas)

1. **Transporte Criptografado (HTTPS Nativo):** Geração automática de certificado autoassinado (`cert.pem` e `key.pem` com ECDSA P-256 e permissão `0600`) na primeira execução (`config/tls.go`). Acesso exclusivo via `https://`.
2. **Autenticação, Sessão e Anti-CSRF (`config/auth.go`):**
   - Login protegido por hash `bcrypt` (senha inicial de 24 caracteres hex gerada no primeiro boot em `config.json`, alterável pelo modal **Perfil** na barra superior).
   - Bloqueio progressivo contra força bruta por IP (5 tentativas -> bloqueio de 5 minutos).
   - Cookies `HttpOnly`, `Secure`, `SameSite=Strict` + validação de cabeçalho `X-CSRF-Token` em todas as mutações (`POST`/`PUT`/`DELETE`/`PATCH`).
   - Cabeçalhos de blindagem HTTP (`Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`).
3. **Ponte de Sistema Blindada (`system/bridge.go`):**
   - O Go nunca executa strings concatenadas via `sh -c`.
   - Parâmetros vindos da UI passam por validação Regex estrita (`^[A-Z0-9_]{1,32}$` e bloqueio de metacaracteres) e são repassados aos scripts `.sh`/`.py` apenas via variáveis de ambiente (`PARAM_*`).
   - Proteção nativa contra desmontagem/formatação de partições e diretórios críticos (`/`, `/boot`, `/etc`, `/var`, `/usr`, `/bin`, `/sbin`, `/lib`, `/lib64`, `/root`).
4. **Allowlist de Leitura de Arquivos (`system/bridge.go`):** A API `/api/bridge/arquivo` permite acesso apenas a caminhos autorizados (`/proc/`, `/sys/`, `/etc/samba/`, `/etc/exports`, `/etc/fstab`, `/etc/os-release`, `/etc/hostname`, `/etc/resolv.conf`, `/var/log/`), bloqueando `/etc/shadow` ou chaves privadas.
5. **Segurança de Plugins (`.zip`) e Auditoria (`system/plugins.go` e `system/audit.go`):**
   - Proteção contra *Zip Slip* (bloqueio de path traversal `../`) na extração e bloqueio de arquivos `.go`, `.so`, `.exe`.
   - Execução restrita apenas aos scripts declarados explicitamente no `manifest.json` do card.
   - Log de auditoria (`/var/log/meu-painel-audit.log` com fallback local) registrando ações críticas e ocultando valores de senhas/tokens.

---

## 4. Contratos da API & Eventos Frontend (Implementados)

### Rotas HTTP (`system/server.go`, `terminal.go` e Cards Nativos)
- `GET /` -> `system/ui/index.html` (inclui Topbar com Terminal, Personalizar Cards, Plugins, Perfil e Sair)
- `GET /login` -> `system/ui/login.html`
- `GET /ui/*` -> Arquivos estáticos de `system/ui/`
- `GET /cards/{id}/{arquivo...}` -> Arquivos estáticos de `home/cards/{id}/` (nativos via `//go:embed all:home/cards`) ou `plugins/cards/{id}/` (externos), bloqueando `scripts/` e `.go`
- `POST /api/auth/login` | `POST /api/auth/logout` | `GET /api/auth/me` | `POST /api/auth/senha`
- `GET /api/config/layout` | `POST /api/config/layout`
- `GET /api/plugins` | `POST /api/plugins/instalar` (multipart `plugin`) | `DELETE /api/plugins/{id}`
- `POST /api/bridge/script` (`{ card_id, script, parametros }`) | `GET /api/bridge/arquivo?caminho=...`
- `GET /api/dependencias?comandos=cmd1,cmd2`
- `POST /api/terminal/exec` (`{ comando, cwd }`) -> `{ ok, saida, erro, cwd }` (timeout de 15m)
- `GET /api/cards/cpu` -> `{ uso_percent, info: { modelo, clock, nucleos, threads }, load_1, load_5, load_15, processos: [{ pid, nome, cpu }] }`
- `GET /api/cards/memoria` -> `{ total_mb, usada_mb, disponivel_mb, cache_mb, uso_percent, swap_total_mb, swap_usada_mb, swap_percent, processos: [{ pid, nome, rss_mb, percent }] }`
- `GET /api/cards/sistema` -> `{ hostname, workgroup, samba_ativo, so, kernel, arquitetura, uptime, virtualizado, ambiente, temperatura, temp_graus, sensores }`
- `POST /api/cards/sistema/identidade` (`{ hostname, workgroup }`) -> altera hostname (`hostnamectl` + `/etc/hosts`) e workgroup (`/etc/samba/smb.conf` + reload `smbd`)
- `GET /api/cards/logs/stream?prioridade=0..7` -> SSE (`journalctl -f -n 40 -o json`)

### SDK Global `window.Painel` & Eventos (`system/ui/app.js`)
- `Painel.fetchAPI(url, opcoes)` — injeta `X-CSRF-Token` automaticamente e redireciona para `/login` em `401`.
- `Painel.rodarScript(cardID, script, parametros)` — aciona `POST /api/bridge/script`.
- `Painel.lerArquivo(caminho)` — aciona `GET /api/bridge/arquivo`.
- `Painel.verificarDependencias(comandos)` — aciona `GET /api/dependencias`.
- `Painel.abrirTerminalComComando(comando)` — dispara `CustomEvent("painel:abrir-terminal", { detail: { comando } })`.
- `document` dispara `CustomEvent("painel:layout-carregado", { detail: { layout, catalogo } })` após renderizar os grids `#grid-metricas` e `#grid-infra`.
- Assinatura esperada nos módulos JS: `export function iniciarSidebar()`, `export function iniciarTerminal()`, `export async function iniciarCard(elementoCard, Painel)`.

---

## 5. Roadmap de Implementação (v1.0)

- [x] **Fase 1: Núcleo Seguro, Layout Dinâmico e UI Base (CONCLUÍDA)**
  - [x] `config/tls.go`, `config/config.go`, `config/auth.go`
  - [x] `system/cache.go`, `system/audit.go`, `system/dependencias.go`, `system/plugins.go`, `system/bridge.go`, `system/server.go`
  - [x] `system/ui/index.html` (com Modal de Perfil/Senha), `system/ui/reset.css`, `system/ui/app.js`, `system/ui/login.html`, `system/ui/login.css`, `system/ui/login.js`
  - [x] `system/ui/sidebar/` (`sidebar.html`, `sidebar.css`, `sidebar.js`)
  - [x] `system/ui/terminal/` (`terminal.html`, `terminal.css`, `terminal.js`, `terminal.go` com timeout 15m)
  - [x] `main.go`, `go.mod` e `.gitignore`
- [x] **Fase 2: Cards Nativos de Monitoramento (Core — CONCLUÍDA)**
  - [x] `cpu` (uso normalizado 0-100% via `/proc/stat`, clock/núcleos/threads, load average e top 5 processos fixos com tabela rígida)
  - [x] `memoria` (RAM, swap, buffers/cache e top 5 processos fixos por RSS com tabela rígida)
  - [x] `sistema` (SO, kernel, uptime, temperatura com fallback VM e modal **Gerenciar** para hostname, workgroup Samba e atualização APT)
  - [x] `logs` (streaming SSE `journalctl` com filtro de prioridade, pausa, limpeza e painel colapsável)
- [ ] **Fase 3: Sistema de Plugins `.zip` e Cards Administrativos (PRÓXIMA)**
  - Plugins oficiais: `discos`, `bancos`, `webservers`, `rede`, `maquinas`, `firewall`, `shares` e `usuarios`.
- [ ] **Fase 4: Empacotamento e Distribuição**
  - Geração de pacote `.deb` via `nfpm` com serviço `systemd` e dependências opcionais mapeadas.
