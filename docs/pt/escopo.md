# Escopo do Projeto — Caramello ("Your best companel")

## 1. Visão Geral
O **Caramello** é um painel leve, seguro e modular de administração e monitoramento de servidores Linux (Debian 12/13), compilado em binário único Go (`CGO_ENABLED=0`, ~2,8 MB) com frontend em HTML5, CSS3 e JavaScript ES Modules puro (zero frameworks externos e zero código inline sob CSP estrito).

---

## 2. Fases de Entrega

### Fase 1 — Núcleo, Autenticação e Segurança Base (Concluída)
* Servidor HTTPS nativo com TLS autoassinado, headers de segurança (CSP estrito, HSTS, `X-Frame-Options: DENY`), proteção contra força bruta por IP, tokens CSRF e sessões `HttpOnly`.
* Três perfis RBAC (`admin`, `operador`, `leitor`) e log de auditoria persistente.

### Fase 2 — Métricas Nativas, Terminal Web e Sidebar Retrátil (Concluída)
* Cards nativos embutidos (`cpu`, `memoria`, `sistema`, `logs` em tempo real via SSE `journalctl`).
* Terminal Web interativo (PTY via WebSocket) e personalização de layout por usuário.

### Fase 3 — Ecossistema Modular de Plugins (Concluída)
* Instalador `.zip` via interface web com verificação de dependências e catálogo dinâmico.
* 15 plugins oficiais entregues: `rede`, `usuarios`, `discos`, `firewall`, `webserver`, `bancos`, `shares`, `maquinas`, `virtualbox`, `docker`, `smart`, `cron`, `backups`, `ia` e `assistente-ia`.

### Fase 4 — Blindagem Criptográfica, Rebranding & Deploy `.deb` (Concluída)
* **Cofre AES-256-GCM + SHA-256:** Verificação criptográfica de integridade e posse `root:root` (`0750`) antes de executar qualquer script `.sh`/`.py`.
* **Identidade Visual Caramello:** Logos SVG em curvas (`favicon.svg`, `logo-vertical.svg`, `logo-horizontal.svg`, `logo-menu.svg`) e Modo Foco em Modal na sidebar retrátil.
* **Empacotamento Debian:** Pacote `.deb` + unit `systemd` (`caramello.service`) validados em bare-metal (`bbyte-srv02`).

### Fase 5 — Internacionalização (`i18n`) & Refinamentos de UI/UX (`v1.1.0` — Concluída)
* Motor leve de tradução de interface (`pt-BR` e `en-US`) via JSON plano + `data-i18n` / `data-i18n-placeholder` / `data-i18n-title` + seletor no login e topbar.
* Grid responsivo de 4 / 6 / 8 colunas na seção de Infraestrutura (Full HD / 2K / 4K), sidebar compacta (`44px` recolhida / `240px` expandida) e Assistente IA bilíngue (`PARAM_IDIOMA`).
* *Pendente opcional:* Flag `--dev` no executável Go para desenvolvimento local.

### Fase 6 — Auditoria de Segurança & Gestão de Segredos (`v1.1.x` — Concluída)
* **SAST/SCA:** GitHub CodeQL e Dependabot ativados; alertas Critical e High de command/path injection mitigados em `bridge.go` e `integridade.go`.
* **Cofre de API Key da IA:** Chaves do Assistente movidas do `localStorage` para o cofre AES-256-GCM do backend, com endpoints `/api/ia/config` e mascaramento no log de auditoria (`APIKEY=***`).
* **Alertas do Terminal:** Alertas restantes do CodeQL em `system/terminal/terminal.go` acompanhados como decisão de produto (terminal root autenticado por design vs. allowlist/sandbox).

### Fase 7 — Modo Multi-Servidor / Cluster (`v1.2.0` — Planejado — Modelo Open Core)
* **Licenciamento Open Core:** Núcleo single-server e os 15 plugins oficiais permanecem abertos à comunidade; módulo Multi-Servidor distribuído sob licença comercial / BSL.
* **Arquitetura Zero-Trust:** Descoberta passiva na LAN via `mDNS` (`_caramello._tcp`), pareamento por token temporário de uso único com *TLS Certificate Pinning*, seletor de nós no cabeçalho superior (sem barra lateral extra) e proxy reverso HTTPS autenticado com propagação de RBAC e auditoria.

---

## 9. Expansão Multi-Servidor (Arquitetura Hub & Spoke)

* **Caramello (Nó Gerenciado — Open Source):** Permanece leve e independente para administração local. A integração com o ambiente multi-servidor é totalmente opcional por meio do plugin **`fleet-agent`** (`mDNS` passivo `_caramello._tcp` + pareamento Zero-Trust por token temporário e *TLS Certificate Pinning*).
* **Caramello Hub (`caramello-hub` — Projeto Complementar):** Painel centralizador instalado em um único servidor mestre para descoberta automática de nós na rede, monitoramento consolidado e proxy reverso HTTPS autenticado.
