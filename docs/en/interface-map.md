# Interface Map — Caramello ("Your best companel")

> **Language:** English | [Português (BR)](../pt/mapa-interface.md)

## 1. Global Layout Shell
* **Login Screen (`/login`):**
  * Top-right language selector (`🇧🇷 PT-BR` / `🇺🇸 EN-US`) anchored at `top: 18px; right: 22px`.
  * Centered authentication card with `logo-vertical.svg`, username/password inputs, and brute-force feedback banner.
* **Top Header Bar (`topbar`):**
  * **Left:** Horizontal brand logo (`logo-horizontal.svg`, `40px` height) + logged-in user & RBAC role badge (`Admin`, `Operator`, `Viewer`).
  * **Right (`34px` uniform height):** `Terminal` (Web PTY), `Customize Cards`, `Plugins`, `Security`, `Sign Out`, and language selector (`margin-left: 14px` spacing).
* **Collapsible Left Sidebar (`sidebar`):**
  * **Dimensions:** `44px` collapsed width / `240px` expanded width (`logo-menu.svg` at `21px` height), horizontally locked icons, `31px` item height.
  * **Modal Focus Mode:** Clicking any card icon opens that card centered on screen (`max-width: 1080px`, `inset: 0; margin: auto;`) with darkened backdrop and `Esc` / outside-click dismissal.

---

## 2. Dashboard Sections & Responsive Grid
* **Metrics & System (`#grid-metricas`):** 4 embedded native cards (`Processor (CPU)`, `Memory (RAM)`, `System & Hardware`, `System Logs (Journald)`).
* **Infrastructure & Services (`#grid-infra`):** Displays all active plugin cards in a responsive multi-column grid:
  * Up to `1920px` (Full HD): **4 columns** per row
  * `1921px` – `2560px` (2K): **6 columns** per row
  * Above `2560px` (4K): **8 columns** per row

---

## 3. Global Modals
* **Customize Dashboard (`#modal-layout`):** Enable, disable, or reorder cards across *Metrics & System*, *Infrastructure & Services*, and *Hidden Cards*.
* **Manage Plugins (`#modal-plugins`):** Upload new `.zip` plugin packages, inspect native vs. external cards, and uninstall external plugins.
* **Security, Access & Audit (`#modal-perfil`):**
  * *My Password:* Change current user password (min. 8 chars).
  * *Panel Users:* Create, edit, or delete panel accounts and RBAC roles (`Admin`, `Operator`, `Viewer`).
  * *Defense Policies:* Configure brute-force lockout thresholds, IP/CIDR allowlists, Web Terminal toggle, and unblock banned IPs.
  * *Audit Log:* Real-time filterable viewer of security and authentication events.
* **Web Terminal (`#terminal-container`):** Interactive `root` PTY shell with quick installation shortcuts. Restricted to the `admin` profile, gated by the `TerminalHabilitado` flag in Defense Policies, with every executed command recorded in the audit log (`CAT=TERMINAL`, `ACAO=EXEC`). CodeQL command/path injection alerts are accepted by design (see security audit report).

---

## 4. Official Plugin Cards (`plugins/cards/`)
1. **Network & Interfaces (`rede`):** IPv4 DHCP/Static, Gateway, DNS, Wi-Fi scan/connect, VLAN (802.1Q), and Bridge management.
2. **Users & Groups (`usuarios`):** Linux user/group lifecycle, primary/secondary group assignment, `sudo` toggle, password reset, and account lock.
3. **Disks & Partitions (`discos`):** Block device inspection, persistent UUID `/etc/fstab` mounting, SWAP control, and destructive formatting with name confirmation.
4. **Firewall (`firewall`):** UFW / Firewalld status toggle and inbound/outbound rule management (Port, Protocol, Source/Destination CIDR, Interface).
5. **Web Servers (`webserver`):** Nginx, Apache2, OpenLiteSpeed, and Lighttpd service control, VHosts, Reverse Proxy, Let's Encrypt / Self-Signed SSL, and PHP-FPM.
6. **Databases (`bancos`):** MariaDB/MySQL, PostgreSQL, and Redis service control, database creation (Charset/Collation), user privileges, and Redis `FLUSHALL`.
7. **File Shares (`shares`):** Samba (SMB/CIFS) and NFS exports, user/group permissions, and `smbpasswd` management.
8. **Network Hosts (`maquinas`):** Local ARP network scanner (`arp-scan`), MAC/vendor identification, and quick ICMP ping.
9. **Virtual Machines (`virtualbox`):** VirtualBox headless power control, vCPU/RAM/Network/ISO adjustments, snapshots, and USB device passthrough. *(Requires VT-x/AMD-V exposed to the host/VM.)*
10. **Docker Containers (`docker`):** Docker Compose stacks (create/edit/up/down/remove), container lifecycle, live CPU/RAM stats, logs, and system prune.
11. **Disk Health (`smart`):** S.M.A.R.T. temperature, power-on hours, detailed attributes modal, and short/extended self-tests.
12. **Scheduled Tasks (`cron`):** Crontab management with quick frequency presets, pause/resume toggle, and custom expressions.
13. **Backups & Snapshots (`backups`):** Automated `.tar.gz` routines, MariaDB/PostgreSQL dumps, retention policies, and cloud sync via `rclone`.
14. **Local AI (`ia`):** Ollama & Llama.cpp installation/service control, NVIDIA GPU detection, model pulls, and `OLLAMA_HOST` network exposure.
15. **AI Assistant (`assistente-ia`):** Bilingual technical assistant (`pt-BR` / `en-US`) multi-provider (Ollama, Gemini, OpenAI/Groq/DeepSeek) with copy and run-in-terminal buttons. API keys are stored in the backend AES-256-GCM vault, never in `localStorage`.
