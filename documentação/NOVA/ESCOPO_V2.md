# Meu Painel — Escopo e Arquitetura do Projeto (v1.0.0)

> **Status:** Fase 1 (Redefinição Arquitetural e Base Segura) — Migração para arquitetura modular vertical por card, dashboard customizável, sistema de plugins sem Go e segurança desde a base.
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
- **Código Limpo**: injeção zero de HTML/CSS no JS. Uso exclusivo de `<template>` e classes CSS.

---

## 2. Stack Tecnológica

| Camada | Escolha | Papel na Arquitetura |
|---|---|---|
| **Backend Núcleo** | Go 1.22+ (`net/http`, `embed`, `crypto`) | Servidor HTTPS, Autenticação, Cache TTL, Ponte de Sistema segura e Gerenciador de Plugins |
| **Frontend Base** | HTML5 + CSS3 + JS Puro (ES Modules) | Carregador dinâmico de layout, Sidebar retrátil, Terminal Web e Modal de Personalização |
| **Cards Nativos (Core)** | Go + HTML/CSS/JS isolados | Métricas de alta frequência (CPU, Memória, Logs SSE, Terminal) |
| **Cards Plugins (`.zip`)** | `manifest.json` + HTML/CSS/JS + Shell (`.sh`) | Módulos administrativos (Discos, Bancos, WebServers, Firewall, Samba/NFS, Identidades, Rede, Máquinas) |
| **Ícones** | FontAwesome Free (local, embutido) | Ícones sem dependência de internet/CDN |
| **Comunicação** | HTTP REST + JSON + SSE | APIs autenticadas e streaming de logs/terminal |

---

## 3. Arquitetura de Segurança (5 Camadas)

1. **Transporte Criptografado (HTTPS Nativo):** Geração automática de certificado autoassinado (`cert.pem` e `key.pem` com ECDSA P-256 e permissão `0600`) na primeira execução.
2. **Autenticação, Sessão e Anti-CSRF:**
   - Login protegido por hash `bcrypt` (senha inicial gerada no setup) ou validação PAM de usuários do grupo `sudo`.
   - Bloqueio progressivo contra força bruta por IP.
   - Cookies `HttpOnly`, `Secure`, `SameSite=Strict` + validação de cabeçalho `X-CSRF-Token` em todas as mutações (`POST`/`DELETE`).
   - Cabeçalhos de blindagem HTTP (`Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`).
3. **Ponte de Sistema Blindada (Anti-Command Injection):**
   - O Go nunca executa strings concatenadas via `sh -c`.
   - Parâmetros vindos da UI passam por validação Regex estrita e são repassados aos scripts `.sh` apenas via variáveis de ambiente (`PARAM_*`).
   - Proteção nativa contra desmontagem/formatação de partições críticas (`/`, `/boot`, `/etc`, `/var`).
4. **Allowlist de Leitura de Arquivos:** A API de leitura de arquivos permite acesso apenas a caminhos autorizados (`/proc/`, `/sys/`, `/etc/samba/`, `/etc/exports`, `/etc/fstab`, `/var/log/`), bloqueando leitura de `/etc/shadow` ou chaves privadas.
5. **Segurança de Plugins (`.zip`) e Auditoria:**
   - Proteção contra *Zip Slip* (bloqueio de path traversal `../`) na extração.
   - Execução restrita apenas aos scripts declarados explicitamente no `manifest.json` do card.
   - Log de auditoria (`/var/log/meu-painel-audit.log`) registrando ações críticas.

---

## 4. Roadmap de Implementação (v1.0)

- [ ] **Fase 1: Núcleo Seguro, Layout Dinâmico e UI Base**
  - Servidor HTTPS (`config/tls.go`), Autenticação (`config/auth.go`), Persistência de Layout (`config/config.go`).
  - Ponte de Sistema (`system/bridge.go`), Cache TTL (`system/cache.go`), Verificador de Dependências (`system/dependencias.go`).
  - Shell `index.html`, `reset.css` enxuto, `app.js` (carregador dinâmico), `sidebar/`, `terminal/` (com `.terminal-sucesso` e `.terminal-erro`) e Modal de Personalização de Cards.
- [ ] **Fase 2: Cards Nativos de Monitoramento (Core)**
  - `cpu` (uso, núcleos, processos) e `memoria` (RAM, swap, processos).
  - `sistema` (SO, kernel, uptime, temperatura com fallback VM) e `logs` (SSE `journalctl` colapsável).
- [ ] **Fase 3: Sistema de Plugins `.zip` e Cards Administrativos**
  - Gerenciador de Plugins (`system/plugins.go`) com reconhecimento automático de `manifest.json` e upload `.zip`.
  - Plugins oficiais: `discos` (listar, montar, desmontar, formatar), `bancos` (MariaDB/PostgreSQL: criar DB, criar usuário, start/stop), `webservers` (Nginx/Apache/OLS: start/stop/restart), `rede` (interfaces, IP, VLAN, Bridge via `nmcli`), `maquinas` (`arp-scan` auto-scan 60s), `firewall` (UFW/Firewalld), `shares` (Samba/NFS + browse + permissões) e `usuarios` (CRUD usuários/grupos, sudo, senhas, bloqueio e políticas PAM `faillock`).
- [ ] **Fase 4: Empacotamento e Distribuição**
  - Geração de pacote `.deb` via `nfpm` com serviço `systemd` e dependências opcionais mapeadas.
