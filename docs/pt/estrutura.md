# Estrutura de Diretórios — Caramello ("Your best companel")

```text
caramello/                          # Repositório principal (pasta local: ~/meu-painel)
├── main.go                         # Ponto de entrada, inicialização de catálogo, integridade e HTTPS
├── go.mod                          # Dependências Go (biblioteca padrão + golang.org/x/crypto)
├── config/
│   ├── auth.go                     # Autenticação, RBAC, rate-limit, sessões e whitelist pública (/ui/img/, /ui/i18n/)
│   ├── config.go                   # Configurações persistentes do servidor e layout
│   └── tls.go                      # Geração e carregamento de certificados TLS
├── system/
│   ├── server.go                   # Roteador HTTP/HTTPS, headers CSP e embed de arquivos estáticos (//go:embed)
│   ├── bridge.go                   # Executor seguro de scripts (.sh/.py), sanitize env, timeout configurável
│   ├── integridade.go              # Cofre criptográfico AES-256-GCM + validação SHA-256 + chmod/chown
│   ├── plugins.go                  # Catálogo dinâmico, instalador/desinstalador .zip e manifestos
│   ├── dependencias.go             # Verificador de pacotes/binários exigidos pelos plugins
│   ├── audit.go                    # Registro estruturado de eventos e alertas de segurança
│   ├── cache.go                    # Cache em memória para leituras frequentes
│   └── ui/
│       ├── index.html              # Dashboard principal Caramello
│       ├── login.html              # Tela de autenticação com seletor de idioma no topo direito
│       ├── app.js                  # Orquestrador frontend, modais globais e API Painel.*
│       ├── login.js                # Lógica de autenticação
│       ├── base.css / reset.css    # Estilos globais, topbar e grid responsivo 4/6/8 colunas
│       ├── login.css               # Estilos isolados da tela /login
│       ├── img/
│       │   ├── favicon.svg         # Ícone do mascote Caramello
│       │   ├── logo-vertical.svg   # Logo vertical (tela de login)
│       │   ├── logo-horizontal.svg # Logo horizontal (topbar do painel — 40px)
│       │   └── logo-menu.svg       # Logo compacto da sidebar expandida (21px)
│       ├── i18n/
│       │   ├── i18n.js             # Motor ES Module (data-i18n, data-i18n-placeholder, data-i18n-title)
│       │   ├── pt-BR.json          # Dicionário plano em Português (Brasil)
│       │   └── en-US.json          # Dicionário plano em Inglês (EUA)
│       ├── sidebar/
│       │   ├── sidebar.html        # Barra lateral retrátil dinâmica com logo-menu.svg
│       │   ├── sidebar.css         # Estilos da sidebar compacta (44px/240px) + Modo Foco em Modal
│       │   └── sidebar.js          # Navegação, expansão em modal, Esc e backdrop
│       └── terminal/               # Terminal web interativo (PTY via WebSocket)
├── home/cards/                     # 4 cards nativos embutidos no binário (cpu, memoria, sistema, logs)
├── plugins/cards/                  # 15 plugins modulares externos (rede, usuarios, discos, firewall, etc.)
│   └── assistente-ia/              # Assistente IA bilíngue multi-provedor + docs/base-conhecimento.md
├── deploy/
│   ├── meu-painel.service          # Unit systemd (/opt/caramello/caramello)
│   ├── empacotar-deb.sh            # Construtor do pacote oficial caramello_1.1.0_amd64.deb
│   └── empacotar-plugins.sh        # Empacotador dos 15 plugins .zip v1.1.0 + SHA256SUMS.txt
├── dist/                           # Artefatos gerados (.deb e plugins-zip/, ignorados no Git)
└── docs/
    ├── pt/
    │   ├── checkpoint.md           # Histórico de progresso e estado atual (v1.1.0 / v1.1.x)
    │   ├── escopo.md               # Roadmap e fases do produto
    │   ├── estrutura.md            # Arquitetura de pastas e responsabilidades
    │   ├── guia-plugins.md         # Especificação oficial para criação de plugins
    │   ├── mapa-interface.md       # Mapa esquemático de botões e modais da UI
    │   └── relatorio-auditoria-seguranca.md  # Relatório SAST/SCA (CodeQL + Dependabot)
    └── en/
        ├── checkpoint.md           # Progress history and current state
        ├── scope.md                # Roadmap and product phases
        ├── structure.md            # Folder architecture and responsibilities
        ├── plugin-guide.md         # Official plugin development specification
        ├── interface-map.md        # Schematic map of UI buttons and modals
        └── security-audit-report.md # SAST/SCA audit report (CodeQL + Dependabot)

---

### Novo Plugin Adicionado (`v1.1.1`)
* `plugins/cards/fleet-agent/` — Anúncio passivo LAN (`mDNS` `_caramello._tcp` via `/etc/avahi/services/caramello.service`), leitura de fingerprint SHA-256 TLS e geração/revogação de tokens de pareamento (`status.sh`, `mdns.sh`, `token.sh`, `revoke.sh`).

* `system/fleet_pair.go` — Handler `POST /api/fleet/pair` para handshake criptográfico Zero-Trust com o `caramello-hub`.
* `plugins/cards/fleet-agent/scripts/telemetry.sh` — Coleta JSON de CPU load, RAM, disco raiz e uptime para o `caramello-hub`.
