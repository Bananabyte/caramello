# Security Audit Report (SAST + SCA) — Caramello

**Repository:** `BananaByte/caramello`  
**Analyzed Branch:** `main`  
**SAST Tool:** GitHub CodeQL (Default setup)  
**SCA Tool:** Dependabot (Dependency graph + alerts + security updates)  
**Scope:** Go backend (`system/`, `config/`), JavaScript/CSS/HTML frontend & plugins, and dependencies (`go.mod`)

---

## 1. Executive Summary

GitHub CodeQL performed an initial SAST scan of the repository and reported **11 open alerts** (2 Critical, 9 High). After architectural hardening and cryptographic secret storage improvements (`v1.1.x`), **8 alerts were mitigated and closed**, while the remaining **3 alerts** in the integrated Web Terminal (`system/terminal/terminal.go`) were documented as accepted risks by design (**Won't fix**).

| Severity | Initial | Closed | Remaining | Category |
|---|---:|---:|---:|---|
| 🔴 Critical | 2 | 1 | 1 | Command Injection (`bridge.go` mitigated; `terminal.go` accepted by design) |
| 🟠 High | 9 | 7 | 2 | Path Injection (`bridge.go` & `integridade.go` mitigated) + Clear-text Storage (resolved) |

---

## 2. Mitigated & Closed Findings (`v1.1.x`)

* **Command & Path Injection in Script Runner (`system/bridge.go` & `system/integridade.go`):** Enforced strict regex allowlists on card IDs and script names, normalized absolute paths (`filepath.Abs` / `filepath.Clean`), verified base directory containment, and validated SHA-256 hashes inside the **AES-256-GCM** encrypted vault before execution.
* **Clear-text Storage of AI API Keys (`plugins/cards/assistente-ia/assistente-ia.js`):** Removed API keys from browser `localStorage`. Keys are now stored exclusively inside the backend **AES-256-GCM** vault (`/api/ia/config`), injected via environment parameters at runtime, and masked (`APIKEY=***`) in audit logs.
* **SCA / Dependabot:** Enabled dependency graph, vulnerability alerts, and automated security updates for `go.mod` (`golang.org/x/crypto` and standard library).

---

## 3. Accepted Risks by Design (Web Terminal)

The remaining **3 CodeQL alerts** in `system/terminal/terminal.go` (1 Critical command execution, 2 High path resolution for `cd`/`cwd`) were reviewed and marked as **Won't fix** with documented architectural justification:

* **Intended Functionality:** The integrated Web Terminal is an administrative PTY shell designed to execute system commands requested by the server administrator.
* **Defense-in-Depth Controls:** Access is strictly restricted to the `admin` RBAC role, disabled by default or gated behind the `TerminalHabilitado` defense policy flag, protected by `HttpOnly` sessions, CSRF tokens, IP/CIDR allowlists, TLS, per-command execution timeouts, and full audit logging (`CAT=TERMINAL`, `ACAO=EXEC`).

---

## 4. Production Hardening: Dedicated Service Account (Least Privilege)

By default, the `.deb` package configures `caramello.service` to run as `root` (`User=root`), ensuring out-of-the-box compatibility with all 15 administrative plugins (disk partitioning, firewall rules, Linux user management, and `systemd` services).

For corporate or hardened production environments, applying the **Principle of Least Privilege** at the operating system level is recommended by isolating the web server process under a dedicated non-login service account:

1. **Create the dedicated system user:**
   ```bash
   sudo useradd --system --no-create-home --shell /usr/sbin/nologin caramello
   ```
2. **Adjust directory ownership (keeping signed plugin scripts owned by `root`):**
   ```bash
   sudo chown -R caramello:caramello /etc/caramello /etc/ssl/caramello /var/lib/caramello
   sudo chown root:caramello /opt/caramello && sudo chmod 0750 /opt/caramello
   sudo touch /var/log/meu-painel-audit.log && sudo chown caramello:caramello /var/log/meu-painel-audit.log
   ```
3. **Grant granular execution in `/etc/sudoers.d/caramello`:**
   ```bash
   echo 'caramello ALL=(root) NOPASSWD: /opt/caramello/plugins/cards/*/scripts/*.sh' | sudo tee /etc/sudoers.d/caramello
   sudo chmod 0440 /etc/sudoers.d/caramello
   ```
4. **Update `/etc/systemd/system/caramello.service`:**
   Change `User=root` and `Group=root` to `User=caramello` and `Group=caramello`, then reload and restart via `sudo systemctl daemon-reload && sudo systemctl restart caramello`.

---

## 5. Multi-Server Handshake Audit (`system/fleet_pair.go`)

The public route `POST /api/fleet/pair` was whitelisted in `config/auth.go` to serve as the initial Zero-Trust pairing endpoint:
* **Applied Controls:** `4 KB` body size cap, 160-bit token entropy (`openssl rand -hex 20`), strict 300-second TTL, single-use invalidation, constant-time comparison (`subtle.ConstantTimeCompare`), and SHA-256 hash-only storage (`0600`, `root:root`).

---

**End of report.**
