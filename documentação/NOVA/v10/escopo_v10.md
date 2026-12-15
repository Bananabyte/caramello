# Escopo do Projeto — Caramello ("Your best companel")

## 1. Visão Geral
O **Caramello** é um painel de administração e monitoramento de servidores Linux (Debian 12/13) leve, seguro e modular, compilado em binário único Go (~2,8 MB) com frontend em HTML5, CSS3 e JavaScript ES Modules nativos (zero frameworks pesados e zero estilos inline).

---

## 2. Fases de Entrega

### Fase 1 — Núcleo, Autenticação e Segurança Base (Concluída)
* Servidor HTTPS nativo com TLS autoassinado, headers de segurança (CSP estrito, HSTS, `X-Frame-Options: DENY`), rate-limiting por IP e sessões `HttpOnly`.
* Três perfis RBAC (`admin`, `operador`, `leitor`) e log de auditoria persistente.

### Fase 2 — Métricas Nativas, Terminal Web e Sidebar Retrátil (Concluída)
* Cards nativos embutidos (`cpu`, `memoria`, `sistema`, `logs` via SSE `journalctl`).
* Terminal web interativo (PTY via WebSocket) e personalização de layout por usuário.

### Fase 3 — Ecossistema Modular de Plugins (Concluída)
* Instalador `.zip` via interface web com verificação de dependências e catálogo dinâmico.
* 15 plugins oficiais entregues: `rede`, `usuarios`, `discos`, `firewall`, `webserver`, `bancos`, `shares`, `maquinas`, `virtualbox`, `docker`, `smart`, `cron`, `backups`, `ia` e `assistente-ia`.

### Fase 4 — Blindagem Criptográfica, Rebranding Caramello & Deploy `.deb` (Concluída)
* **Cofre AES-256-GCM + SHA-256:** Verificação criptográfica de integridade e posse `root:root` (`0750`) antes de executar qualquer script `.sh`.
* **Rebranding Caramello:** Identidade visual completa (*"Your best companel"*), logos SVG em curvas (`favicon.svg`, `logo-vertical.svg`, `logo-horizontal.svg`).
* **Modo Foco em Modal:** Expansão centralizada de qualquer card ao clicar no respectivo ícone da sidebar retrátil.
* **Empacotamento Debian:** Pacote `caramello_1.0.0_amd64.deb` + unit `systemd` (`caramello.service`) validados em bare-metal (`bbyte-srv02`).

### Fase 5 — Internacionalização (`i18n`) e Lançamento Público (`v1.1.0` — Próxima)
* Motor leve de tradução de interface (`pt-BR` e `en-US`) via JSON + `data-i18n` + seletor no cabeçalho/login.
* Aliases em inglês na API JS para desenvolvedores internacionais de plugins.
* Publicação da Release oficial no GitHub com `.deb` e pacotes `.zip` assinados.

### Fase 6 — Modo Multi-Servidor / Cluster (`v1.2.0` — Open Core)
* Descoberta automática de nós na LAN via `mDNS` (`_caramello._tcp`).
* Pareamento Zero-Trust com token de uso único e *TLS Certificate Pinning*.
* Seletor de nó no cabeçalho superior com proxy reverso HTTPS transparente (mantendo o layout limpo sem sidebar extra).
* Definição de licenciamento híbrido (*Open Core*): núcleo single-server open-source e recursos multi-servidor sob licença comercial/apoiador.
