# Directory Structure — Caramello ("Your best companel")

> **Language:** English | [Português (BR)](../estrutura.md)

```text
caramello/                          # Main repository (local folder: ~/meu-painel)
├── main.go                         # Entry point, catalog initialization, integrity check, and HTTPS
├── go.mod                          # Go dependencies (standard library + golang.org/x/crypto)
├── config/
│   ├── auth.go                     # Authentication, RBAC, rate-limiting, sessions, and public whitelist (/ui/img/, /ui/i18n/)
│   ├── config.go                   # Persistent server and layout configuration
│   └── tls.go                      # TLS certificate generation and loading
├── system/
│   ├── server.go                   # HTTP/HTTPS router, CSP headers, and embedded static assets (//go:embed)
│   ├── bridge.go                   # Safe script runner (.sh/.py), env sanitization, configurable timeout
│   ├── integridade.go              # AES-256-GCM encrypted vault + SHA-256 verification + chmod/chown
│   ├── plugins.go                  # Dynamic catalog, .zip installer/uninstaller, and manifests
│   ├── dependencias.go             # System package/binary dependency checker for plugins
│   ├── audit.go                    # Structured security event and alert logger
│   ├── cache.go                    # In-memory cache for frequent reads
│   └── ui/
│       ├── index.html              # Main Caramello dashboard
│       ├── login.html              # Authentication screen with top-right language selector
│       ├── app.js                  # Frontend orchestrator, global modals, and Painel.* API
│       ├── login.js                # Authentication logic
│       ├── base.css / reset.css    # Global styles, topbar, and responsive 4/6/8-column grid
│       ├── login.css               # Isolated styles for /login
│       ├── img/
│       │   ├── favicon.svg         # Caramello mascot browser icon
│       │   ├── logo-vertical.svg   # Vertical logo (login screen)
│       │   ├── logo-horizontal.svg # Horizontal logo (topbar — 40px)
│       │   └── logo-menu.svg       # Compact logo for expanded sidebar (21px)
│       ├── i18n/
│       │   ├── i18n.js             # ES Module engine (data-i18n, data-i18n-placeholder, data-i18n-title)
│       │   ├── pt-BR.json          # Flat dictionary in Portuguese (Brazil)
│       │   └── en-US.json          # Flat dictionary in English (US)
│       ├── sidebar/
│       │   ├── sidebar.html        # Dynamic collapsible sidebar with logo-menu.svg
│       │   ├── sidebar.css         # Compact sidebar styles (44px/240px) + Modal Focus Mode
│       │   └── sidebar.js          # Navigation, modal expansion, Esc, and backdrop handling
│       └── terminal/               # Interactive Web Terminal (PTY over WebSocket)
├── home/cards/                     # 4 embedded native cards (cpu, memoria, sistema, logs)
├── plugins/cards/                  # 15 external modular plugins (rede, usuarios, discos, firewall, etc.)
│   └── assistente-ia/              # Bilingual multi-provider AI Assistant + docs/base-conhecimento.md
├── deploy/
│   ├── meu-painel.service          # systemd unit (/opt/caramello/caramello)
│   ├── empacotar-deb.sh            # Official Debian package builder (caramello_1.1.0_amd64.deb)
│   └── empacotar-plugins.sh        # Packager for the 15 v1.1.0 plugin .zips + SHA256SUMS.txt
├── dist/                           # Build artifacts (.deb and plugins-zip/, ignored in Git)
└── docs/
    ├── checkpoint.md               # Progress history and current state (PT-BR)
    ├── escopo.md                   # Product roadmap and phases (PT-BR)
    ├── estrutura.md                # Directory architecture and responsibilities (PT-BR)
    ├── guia-plugins.md             # Official plugin development specification (PT-BR)
    ├── mapa-interface.md           # Schematic map of UI buttons and modals (PT-BR)
    └── en/                         # English documentation
        ├── checkpoint.md           # Progress history and current state (EN)
        ├── scope.md                # Product roadmap and phases (EN)
        ├── structure.md            # Directory architecture and responsibilities (EN)
        ├── plugin-guide.md         # Official plugin development specification (EN)
        └── interface-map.md        # Schematic map of UI buttons and modals (EN)
```
