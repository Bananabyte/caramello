# Project Checkpoint — Caramello ("Your best companel")

**Last Updated:** December 17, 2026  
**Current Version:** `v1.1.0` (Complete i18n, Responsive UI & Rebranding)  
**Official Repository:** `https://github.com`

---

## 1. Completed Milestones (`v1.0.0` → `v1.1.0`)

### A. Complete Internationalization (`pt-BR` & `en-US`)
* **ES Module Engine (`system/ui/i18n/i18n.js`):** Instant translation without external dependencies via `[data-i18n]`, `[data-i18n-placeholder]`, and `[data-i18n-title]`, with automatic browser language detection, `localStorage` persistence, and the `window.Painel.t(key, fallback)` helper.
* **Flat Dictionaries (`system/ui/i18n/pt-BR.json` & `en-US.json`):** 100% UI coverage — login screen, topbar, sidebar, global modals, 4 native cards (`cpu`, `memoria`, `sistema`, `logs`), 15 external plugins (internal modals, dynamic confirmations, and tooltips), and `assistente-ia` answering in the active language via `PARAM_IDIOMA`.

### B. Visual Identity, Responsive Layout & Compact Sidebar
* **Vector Assets (`system/ui/img/`):** `favicon.svg`, `logo-vertical.svg` (login), `logo-horizontal.svg` (topbar, `40px` height), and `logo-menu.svg` (expanded sidebar, `21px` height).
* **Header & Login Alignment:** Language selector pinned to the top-right of `/login` and to the right of the *Logout* button (`margin-left: 14px`) in the main topbar (`height: 34px`).
* **Responsive Grid in Infrastructure & Services:** Active cards arranged in **4 columns** up to `1920px` (Full HD), **6 columns** from `1921px` to `2560px` (2K), and **8 columns** above `2560px` (4K).
* **Compact Collapsible Sidebar & Focus Mode:** Collapsed width `44px` (expanded `240px`), icons horizontally fixed, compact vertical spacing (`31px` per item, `0px` gap), and centered modal expansion (`inset: 0; margin: auto;`).

### C. Cryptographic Security & Debian Packaging (`v1.1.0`)
* **AES-256-GCM + SHA-256 Vault (`system/integridade.go`):** Cryptographic signing and verification of all `.sh`/`.py` scripts with `root:root` ownership (`0750`).
* **`v1.1.0` Packages:** `deploy/empacotar-plugins.sh` (15 `.zip` `v1.1.0` + `SHA256SUMS.txt` in `dist/plugins-zip/`) and `deploy/empacotar-deb.sh` (`dist/caramello_1.1.0_amd64.deb` + `systemd` unit).

### D. Security Audit SAST/SCA & Secrets Vault (`v1.1.x`)
* **GitHub CodeQL (SAST) & Dependabot (SCA):** Enabled on `BananaByte/caramello`.
  * Initial scan: **11 open alerts** (2 Critical, 9 High).
  * Mitigated and closed: **7 alerts** across `system/bridge.go` and `system/integridade.go` (command injection and path injection), including absolute-path normalization (`filepath.Abs`) on both sides of validation.
  * Additional closed: **1 High alert** in `plugins/cards/assistente-ia/assistente-ia.js` (clear-text storage) after moving the API Key to the AES-256-GCM vault.
* **AI Assistant API Key moved to AES-256-GCM Vault:**
  * `system/integridade.go`: added `Segredos map[string]string` to the encrypted vault + `SalvarSegredoCofre` / `LerSegredoCofre`.
  * `config/config.go`: added `ConfigIA` (`provedor`, `endpoint`, `modelo`) and automatic migration for legacy `config.json`.
  * `system/server.go`: added `GET /api/ia/config` (never returns the key, only `tem_apikey`) and `POST /api/ia/config` (stores the key in the vault).
  * `system/bridge.go`: injects `PARAM_APIKEY` from the vault for `assistente-ia/perguntar.sh` and masks it as `APIKEY=***` in audit logs.
  * `plugins/cards/assistente-ia/assistente-ia.js`: no longer stores the API Key in `localStorage`; configuration is loaded from and saved to the backend.
* **Accepted risks by design (Web Terminal):** the 3 remaining CodeQL alerts in `system/terminal/terminal.go` (#2 Critical and #9/#10 High) were marked as documented **Won't fix** on GitHub. Rationale: the Web Terminal is an authenticated administrative PTY shell restricted to the `admin` RBAC profile, gated by the `TerminalHabilitado` flag in Defense Policies, protected by CSRF, IP allowlist, TLS, and per-command timeout, with every execution recorded in the audit log (`CAT=TERMINAL`, `ACAO=EXEC`). Executing arbitrary commands is the intended feature of the terminal.
* **Operational findings:**
  * Old Gemini API key exposed in `/var/log/meu-painel-audit.log` was revoked at Google AI Studio.
  * VirtualBox inside the Debian VM reports `VERR_VMX_NO_VMX`: nested virtualization is not exposed by the host hypervisor (`/proc/cpuinfo` has no `vmx`/`svm`), not a panel defect.

---

## 2. Planned Next Steps

1. **GitHub `v1.1.0` Release:** Publish `caramello_1.1.0_amd64.deb`, the 15 plugin `.zip` files, and `SHA256SUMS.txt`.
2. **Remaining CodeQL Alerts (Terminal Web):** Decide between documented "Won't fix" (authenticated root terminal by design) or allowlist/sandbox for `cwd` and commands (`system/terminal/terminal.go`).
3. **`--dev` Flag in the Go Binary (`v1.1.x`):** Development mode in `main.go`, `system/integridade.go`, and `system/bridge.go` for local tests between `bananabyte` and `root`.
4. **Multi-Server / Cluster Mode (`v1.2.0` — Open Core):** Passive LAN discovery via `mDNS` (`_caramello._tcp`), Zero-Trust pairing with temporary token and TLS Certificate Pinning, node selector in the topbar, and authenticated HTTPS reverse proxy.

---

## `v1.1.1` Update — Multi-Server Agent (`fleet-agent`) & Hub Architecture

* **`fleet-agent` Plugin (`v1.1.1`):** Created and validated on both development (`debian13-dev`) and production (`bbyte-srv02`). Enables/disables passive LAN discovery via `mDNS` (`_caramello._tcp` using `avahi-daemon`), displays the node's SHA-256 TLS certificate fingerprint, and generates 5-minute pairing tokens stored as SHA-256 hashes in `/etc/caramello/fleet-agent.json`.
* **Updated Inventory:** **20 total cards** (4 built-in + 16 external `.zip` plugins).
* **Code Standard:** All new code (variables, functions, scripts, and internal modules) is written in **English**, while keeping the bilingual UI (`pt-BR` / `en-US`).
* **Architectural Separation (Hub & Spoke):** Centralized multi-server orchestration will live in a separate repository (**`caramello-hub`**), keeping **Caramello** lightweight (`~2.8 MB`).

### Zero-Trust Integration with `Caramello Hub` (`v1.1.2-dev`)
* **Endpoint `POST /api/fleet/pair` (`system/fleet_pair.go`):** Validates 5-minute pairing tokens generated by `fleet-agent` via `subtle.ConstantTimeCompare`, issues a per-Hub `cluster_key`, stores only SHA-256 hashes in `/etc/caramello/fleet-agent.json` (`0600`), and invalidates the token immediately after use.
* **Passive Telemetry (`fleet-agent/scripts/telemetry.sh`):** Added lightweight metrics script (`/proc/loadavg`, `/proc/meminfo`, `/proc/uptime`, and `/` disk usage) executed over the authenticated bridge to feed **Caramello Hub** real-time indicators.
