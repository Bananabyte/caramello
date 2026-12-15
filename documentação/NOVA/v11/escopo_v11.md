# Escopo do Projeto — Caramello ("Your best companel")

## Visão Geral
Painel leve, seguro e modular de administração e monitoramento de servidores Linux Debian em binário único Go (`CGO_ENABLED=0`) com frontend em HTML5, CSS3 e JavaScript ES Modules puro, sem dependências pesadas de runtime.

---

## Fases Concluídas
* **Fase 1 a 3 — Núcleo, Autenticação & RBAC:** Binário Go embutindo UI (`//go:embed`), TLS autoassinado, proteção contra força bruta, CSRF, CSP estrito, perfis (`admin`, `operador`, `leitor`), trilha de auditoria e Terminal Web integrado.
* **Fase 4 (`v1.0.0`) — Segurança de Plugins, Rebranding & Deploy `.deb`:**
  * Cofre criptográfico **AES-256-GCM + SHA-256** para scripts `.sh`/`.py` e permissão `root:root` (`0750`).
  * 4 cards nativos (`cpu`, `memoria`, `sistema`, `logs`) + 15 plugins externos (`rede`, `usuarios`, `discos`, `firewall`, `webserver`, `bancos`, `shares`, `maquinas`, `virtualbox`, `docker`, `smart`, `cron`, `backups`, `ia`, `assistente-ia`).
  * Identidade visual **Caramello** (*"Your best companel"*) com logos SVG em curvas, Modo Foco em Modal na sidebar e empacotamento oficial `.deb` + `systemd`.

---

## Fase 5 (`v1.1.0`) — Internacionalização (`i18n`) & Refinamentos DX (Em Andamento)
* Motor leve de `i18n` (`pt-BR` e `en-US`) sem bibliotecas externas, com detecção automática do navegador, persistência em `localStorage` e seletor no login e cabeçalho.
* Flag `--dev` no executável Go para fluxo fluido entre Git (`bananabyte`) e execução privilegiada (`root`).

---

## Fase 6 (`v1.2.0`) — Modo Multi-Servidor / Cluster (Planejado — Modelo Open Core)
* **Licenciamento Open Core:** Núcleo single-server e plugins atuais permanecem abertos à comunidade; módulo Multi-Servidor distribuído sob licença comercial / BSL.
* **Arquitetura Zero-Trust:** Descoberta passiva na LAN via mDNS (`_caramello._tcp`), pareamento por token temporário de uso único com **TLS Certificate Pinning**, seletor de nós no cabeçalho superior (sem barra lateral extra) e proxy reverso HTTPS autenticado com propagação de RBAC e auditoria.
