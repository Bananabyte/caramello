# Project Checkpoint — Caramello ("Your best companel")

> **Language:** English | [Português (BR)](../checkpoint.md)

**Last Updated:** December 16, 2026  
**Current Version:** `v1.1.0` (Full Internationalization, Responsive UI & Rebranding)  
**Official Repository:** `https://github.com`

---

## 1. Completed Milestones (`v1.0.0` → `v1.1.0`)

### A. Full Internationalization (`pt-BR` & `en-US`)
* **ES Module Engine (`system/ui/i18n/i18n.js`):** Instant zero-dependency translation via `[data-i18n]`, `[data-i18n-placeholder]`, and `[data-i18n-title]`, featuring automatic browser language detection, `localStorage` persistence, and the `window.Painel.t(key, fallback)` helper.
* **Flat Dictionaries (`system/ui/i18n/pt-BR.json` & `en-US.json`):** 100% UI coverage — login page, top bar, sidebar, global modals, all 4 native cards (`cpu`, `memoria`, `sistema`, `logs`), all 15 external plugins (internal modals, dynamic confirmations, and tooltips), and `assistente-ia` replying in the active UI language via `PARAM_IDIOMA`.

### B. Visual Identity, Responsive Layout & Compact Sidebar
* **Vector Assets (`system/ui/img/`):** `favicon.svg`, `logo-vertical.svg` (login), `logo-horizontal.svg` (topbar at `40px` height), and `logo-menu.svg` (expanded sidebar at `21px` height).
* **Aligned Header & Login:** Language selector anchored at the top-right corner of `/login` and to the right of the *Sign Out* button (`margin-left: 14px`) on the main topbar (`height: 34px`).
* **Responsive Grid in Infrastructure & Services:** Displays all active cards arranged in **4 columns** up to `1920px` (Full HD), **6 columns** from `1921px` to `2560px` (2K), and **8 columns** above `2560px` (4K).
* **Compact Collapsible Sidebar & Focus Mode:** Collapsed width optimized to `44px` (expanded `240px`), horizontally locked icons during transition, compact vertical spacing (`31px` per item, `0px` gap), and centered modal expansion (`inset: 0; margin: auto;`).

### C. Cryptographic Security & Debian Packaging (`v1.1.0`)
* **AES-256-GCM + SHA-256 Vault (`system/integridade.go`):** Cryptographic signing and verification of all `.sh`/`.py` scripts owned by `root:root` (`0750`).
* **`v1.1.0` Packages:** Scripts `deploy/empacotar-plugins.sh` (15 `v1.1.0` `.zip` packages + `SHA256SUMS.txt` in `dist/plugins-zip/`) and `deploy/empacotar-deb.sh` (`dist/caramello_1.1.0_amd64.deb` + `systemd` unit).

---

## 2. Planned Next Steps

1. **`--dev` CLI Flag in Go Binary (`v1.1.x`):** Development mode in `main.go`, `system/integridade.go`, and `system/bridge.go` to streamline local testing between `bananabyte` and `root`.
2. **`v1.1.0` GitHub Release:** Publish `caramello_1.1.0_amd64.deb`, the 15 plugin `.zip` packages, and `SHA256SUMS.txt`.
3. **Multi-Server / Cluster Mode (`v1.2.0` — Open Core):** Passive LAN discovery via `mDNS` (`_caramello._tcp`), Zero-Trust pairing with single-use temporary tokens and *TLS Certificate Pinning*, top-header node selector, and authenticated HTTPS reverse proxy.
