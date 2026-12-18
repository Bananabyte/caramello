# Directory Structure — Caramello ("Your best companel")

```text
caramello/                          # Main repository (local folder: ~/meu-painel)
├── main.go                         # Entry point, catalog init, integrity vault and HTTPS
├── go.mod                          # Go dependencies (standard library + golang.org/x/crypto)
├── config/
│   ├── auth.go                     # Authentication, RBAC, rate-limit, sessions and public whitelist (/ui/img/, /ui/i18n/)
│   ├── config.go                   # Persistent server settings, layout and IA metadata (ConfigIA)
│   └── tls.go                      # TLS certificate generation and loading
├── system/
│   ├── server.go                   # HTTP/HTTPS router, CSP headers, embedded static files (//go:embed) and /api/ia/config endpoints
│   ├── bridge.go                   # Safe script executor (.sh/.py), env sanitization, timeout, vault key injection for assistente-ia
│   ├── integridade.go              # AES-256-GCM vault (hashes + secrets) + SHA-256 validation + chmod/chown
│   ├── plugins.go                  # Dynamic catalog, .zip installer/uninstaller and manifests
│   ├── dependencias.go             # Package/binary dependency checker for plugins
│   ├── audit.go                    # Structured event and security alert logging
│   ├── cache.go                    # In-memory cache for frequent reads
│   └── ui/
│       ├── index.html              # Main Caramello dashboard
│       ├── login.html              # Authentication screen with language selector at top-right
│       ├── app.js                  # Frontend orchestrator, global modals and Painel.* API
│       ├── login.js                # Authentication logic
│       ├── base.css / reset.css    # Global styles, topbar and responsive 4/6/8-column grid
│       ├── login.css               # Isolated /login styles
│       ├── img/
│       │   ├── favicon.svg         # Caramello mascot icon
│       │   ├── logo-vertical.svg   # Vertical logo (login screen)
│       │   ├── logo-horizontal.svg # Horizontal logo (panel topbar — 40px)
│       │   └── logo-menu.svg       # Compact expanded sidebar logo (21px)
│       ├── i18n/
│       │   ├── i18n.js             # ES Module engine (data-i18n, data-i18n-placeholder, data-i18n-title)
│       │   ├── pt-BR.json          # Flat Portuguese (Brazil) dictionary
│       │   └── en-US.json          # Flat English (US) dictionary
│       ├── sidebar/
│       │   ├── sidebar.html        # Dynamic collapsible sidebar with logo-menu.svg
│       │   ├── sidebar.css         # Compact sidebar styles (44px/240px) + Focus Mode modal
│       │   └── sidebar.js          # Navigation, modal expansion, Esc and backdrop
│       └── terminal/               # Interactive web terminal (PTY via WebSocket)
├── home/cards/                     # 4 native cards embedded in the binary (cpu, memoria, sistema, logs)
├── plugins/cards/                  # 15 external modular plugins (rede, usuarios, discos, firewall, etc.)
│   └── assistente-ia/              # Bilingual multi-provider AI assistant + docs/base-conhecimento.md
├── deploy/
│   ├── meu-painel.service          # systemd unit (/opt/caramello/caramello)
│   ├── empacotar-deb.sh            # Official package builder caramello_1.1.0_amd64.deb
│   └── empacotar-plugins.sh        # Builder for the 15 plugin .zip v1.1.0 + SHA256SUMS.txt
├── dist/                           # Generated artifacts (.deb and plugins-zip/, ignored in Git)
└── docs/
    ├── checkpoint.md               # Progress history and current state (v1.1.0 / v1.1.x audit)
    ├── escopo.md                   # Roadmap and product phases
    ├── estrutura.md                # Folder architecture and responsibilities
    ├── guia-plugins.md             # Official plugin development specification
    ├── mapa-interface.md           # Schematic map of UI buttons and modals
    └── relatorio-auditoria-seguranca.md  # SAST/SCA audit report (CodeQL + Dependabot)

---

### New Plugin Added (`v1.1.1`)
* `plugins/cards/fleet-agent/` — Passive LAN discovery (`mDNS` `_caramello._tcp` via `/etc/avahi/services/caramello.service`), SHA-256 TLS fingerprint inspection, and pairing token generation/revocation (`status.sh`, `mdns.sh`, `token.sh`, `revoke.sh`).

* `system/fleet_pair.go` — Handler `POST /api/fleet/pair` for Zero-Trust cryptographic handshake with `caramello-hub`.
* `plugins/cards/fleet-agent/scripts/telemetry.sh` — JSON collector for CPU load, RAM, root disk, and uptime for `caramello-hub`.
