# Project Scope — Caramello ("Your best companel")

## 1. Overview
**Caramello** is a lightweight, secure, modular Linux server administration and monitoring panel (Debian 12/13), compiled into a single Go binary (`CGO_ENABLED=0`, ~2.8 MB) with a frontend built on HTML5, CSS3, and pure JavaScript ES Modules (zero external frameworks and zero inline code under strict CSP).

---

## 2. Delivery Phases

### Phase 1 — Core, Authentication & Base Security (Completed)
* Native HTTPS server with self-signed TLS, security headers (strict CSP, HSTS, `X-Frame-Options: DENY`), per-IP brute-force protection, CSRF tokens, and `HttpOnly` sessions.
* Three RBAC profiles (`admin`, `operador`, `leitor`) and persistent audit log.

### Phase 2 — Native Metrics, Web Terminal & Collapsible Sidebar (Completed)
* Embedded native cards (`cpu`, `memoria`, `sistema`, `logs` in real time via SSE `journalctl`).
* Interactive Web Terminal (PTY via WebSocket) and per-user layout customization.

### Phase 3 — Modular Plugin Ecosystem (Completed)
* Web-based `.zip` installer with dependency checks and dynamic catalog.
* 15 official plugins delivered: `rede`, `usuarios`, `discos`, `firewall`, `webserver`, `bancos`, `shares`, `maquinas`, `virtualbox`, `docker`, `smart`, `cron`, `backups`, `ia`, and `assistente-ia`.

### Phase 4 — Cryptographic Hardening, Rebranding & `.deb` Deploy (Completed)
* **AES-256-GCM + SHA-256 Vault:** Cryptographic integrity verification and `root:root` (`0750`) ownership before executing any `.sh`/`.py` script.
* **Caramello Visual Identity:** Curved SVG logos (`favicon.svg`, `logo-vertical.svg`, `logo-horizontal.svg`, `logo-menu.svg`) and Focus Mode modal in the collapsible sidebar.
* **Debian Packaging:** `.deb` package + `systemd` unit (`caramello.service`) validated on bare-metal (`bbyte-srv02`).

### Phase 5 — Internationalization (`i18n`) & UI/UX Refinements (`v1.1.0` — Completed)
* Lightweight UI translation engine (`pt-BR` and `en-US`) via flat JSON + `data-i18n` / `data-i18n-placeholder` / `data-i18n-title` + selector on login and topbar.
* Responsive 4 / 6 / 8-column grid in Infrastructure (Full HD / 2K / 4K), compact sidebar (`44px` collapsed / `240px` expanded), and bilingual AI Assistant (`PARAM_IDIOMA`).
* *Optional pending:* `--dev` flag in the Go executable for local development.

### Phase 6 — Security Audit & Secrets Management (`v1.1.x` — Completed)
* **SAST/SCA:** GitHub CodeQL and Dependabot enabled; Critical and High command/path injection alerts mitigated in `bridge.go` and `integridade.go`.
* **AI API Key Vault:** Assistant API keys moved from browser `localStorage` to the backend AES-256-GCM vault, with `/api/ia/config` endpoints and masked audit logging (`APIKEY=***`).
* **Terminal Alerts:** Remaining CodeQL alerts in `system/terminal/terminal.go` tracked as a product decision (authenticated root terminal by design vs. allowlist/sandbox).

### Phase 7 — Multi-Server / Cluster Mode (`v1.2.0` — Planned — Open Core Model)
* **Open Core Licensing:** Single-server core and the 15 official plugins remain open to the community; the Multi-Server module is distributed under a commercial / BSL license.
* **Zero-Trust Architecture:** Passive LAN discovery via `mDNS` (`_caramello._tcp`), single-use temporary token pairing with TLS Certificate Pinning, node selector in the topbar (no extra sidebar), and authenticated HTTPS reverse proxy with RBAC and audit propagation.

---

## 9. Multi-Server Expansion (Hub & Spoke Architecture)

* **Caramello (Managed Node — Open Source):** Remains lightweight and standalone for single-server administration. Multi-server integration is strictly opt-in via the **`fleet-agent`** plugin (passive `mDNS` `_caramello._tcp` + Zero-Trust pairing token and *TLS Certificate Pinning*).
* **Caramello Hub (`caramello-hub` — Companion Project):** Central management server deployed on a single master host for automatic LAN discovery, consolidated fleet monitoring, and authenticated HTTPS reverse proxying.
