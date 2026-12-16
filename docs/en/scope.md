# Project Scope — Caramello ("Your best companel")

> **Language:** English | [Português (BR)](../escopo.md)

## 1. Overview
**Caramello** is a lightweight, secure, and modular Linux server administration and monitoring panel (Debian 12/13), compiled into a single static Go binary (`CGO_ENABLED=0`, ~2.8 MB) with a pure HTML5, CSS3, and native JavaScript ES Modules frontend (zero external frameworks and zero inline code under strict CSP).

---

## 2. Delivery Phases

### Phase 1 — Core, Authentication & Baseline Security (Completed)
* Native HTTPS server with self-signed TLS, security headers (strict CSP, HSTS, `X-Frame-Options: DENY`), IP brute-force rate limiting, CSRF tokens, and `HttpOnly` sessions.
* Three RBAC profiles (`admin`, `operador`, `leitor`) and persistent audit logging.

### Phase 2 — Native Metrics, Web Terminal & Collapsible Sidebar (Completed)
* Embedded native cards (`cpu`, `memoria`, `sistema`, and real-time `logs` via SSE `journalctl`).
* Interactive Web Terminal (PTY over WebSocket) and per-user layout customization.

### Phase 3 — Modular Plugin Ecosystem (Completed)
* Web-based `.zip` installer with dependency verification and dynamic catalog.
* 15 official plugins delivered: `rede`, `usuarios`, `discos`, `firewall`, `webserver`, `bancos`, `shares`, `maquinas`, `virtualbox`, `docker`, `smart`, `cron`, `backups`, `ia`, and `assistente-ia`.

### Phase 4 — Cryptographic Hardening, Rebranding & `.deb` Packaging (Completed)
* **AES-256-GCM + SHA-256 Vault:** Cryptographic integrity verification and `root:root` (`0750`) ownership enforcement before executing any `.sh`/`.py` script.
* **Caramello Visual Identity:** Curved vector SVG logos (`favicon.svg`, `logo-vertical.svg`, `logo-horizontal.svg`, `logo-menu.svg`) and Modal Focus Mode in the collapsible sidebar.
* **Debian Packaging:** `.deb` package + `systemd` unit (`caramello.service`) validated on bare-metal (`bbyte-srv02`).

### Phase 5 — Internationalization (`i18n`) & UI/UX Refinements (`v1.1.0` — Completed)
* Lightweight UI translation engine (`pt-BR` and `en-US`) via flat JSON + `data-i18n` / `data-i18n-placeholder` / `data-i18n-title` + language selector on login and topbar.
* Responsive 4 / 6 / 8 column grid in the Infrastructure section (Full HD / 2K / 4K), compact sidebar (`44px` collapsed / `240px` expanded), and bilingual AI Assistant (`PARAM_IDIOMA`).
* *Optional follow-up:* `--dev` CLI flag in the Go binary for local development workflows.

### Phase 6 — Multi-Server / Cluster Mode (`v1.2.0` — Planned — Open Core Model)
* **Open Core Licensing:** Single-server core and the 15 official plugins remain open to the community; the Multi-Server module will be distributed under a commercial / BSL license.
* **Zero-Trust Architecture:** Passive LAN discovery via `mDNS` (`_caramello._tcp`), Zero-Trust pairing with single-use temporary tokens and *TLS Certificate Pinning*, top-header node selector (no extra sidebar), and authenticated HTTPS reverse proxy with RBAC and audit propagation.
