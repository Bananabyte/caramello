# Estrutura de Diretórios — Caramello ("Your best companel")

```text
meu-painel/                         # Repositório principal (binário compilado: caramello)
├── main.go                         # Ponto de entrada, inicialização de catálogo, integridade e HTTPS
├── go.mod                          # Dependências Go (biblioteca padrão + golang.org/x/crypto)
├── config/
│   ├── auth.go                     # Autenticação, RBAC, rate-limit, sessões e whitelist pública (/ui/img/)
│   ├── config.go                   # Configurações persistentes do servidor e layout
│   └── tls.go                      # Geração e carregamento de certificados TLS
├── system/
│   ├── server.go                   # Roteador HTTP/HTTPS, headers CSP e embed de arquivos estáticos
│   ├── bridge.go                   # Executor seguro de scripts (.sh/.py), sanitize env, timeout configurável
│   ├── integridade.go              # Cofre criptográfico AES-256-GCM + validação SHA-256 + chmod/chown
│   ├── plugins.go                  # Catálogo dinâmico, instalador/desinstalador .zip e manifestos
│   ├── dependencias.go             # Verificador de pacotes/binários exigidos pelos plugins
│   ├── audit.go                    # Registro estruturado de eventos e alertas de segurança
│   ├── cache.go                    # Cache em memória para leituras frequentes
│   └── ui/
│       ├── index.html              # Dashboard principal (Caramello — Your best companel)
│       ├── login.html              # Tela de autenticação com logo-vertical.svg
│       ├── app.js                  # Orquestrador frontend, modais globais e API Painel.*
│       ├── login.js                # Lógica de autenticação
│       ├── base.css / reset.css / login.css
│       ├── img/
│       │   ├── favicon.svg         # Ícone do mascote Caramello
│       │   ├── logo-vertical.svg   # Logo vertical (tela de login)
│       │   └── logo-horizontal.svg # Logo horizontal (topbar do painel)
│       ├── sidebar/
│       │   ├── sidebar.html        # Barra lateral retrátil dinâmica
│       │   ├── sidebar.css         # Estilos da sidebar + Modo Foco em Modal (.card-destaque-foco)
│       │   └── sidebar.js          # Navegação, expansão em modal, Esc e backdrop
│       └── terminal/               # Terminal web interativo
├── home/cards/                     # Cards nativos embutidos no binário (cpu, memoria, sistema, logs)
├── plugins/cards/                  # 15 plugins modulares externos (rede, usuarios, discos, firewall, etc.)
│   └── assistente-ia/              # Assistente IA multi-provedor + docs/base-conhecimento.md
├── deploy/
│   ├── meu-painel.service          # Unit systemd (/opt/caramello/caramello)
│   ├── empacotar-deb.sh            # Construtor do pacote oficial caramello_1.0.0_amd64.deb
│   └── empacotar-plugins.sh        # Empacotador dos 15 plugins .zip + SHA256SUMS.txt
└── documentacao/
    ├── checkpoint.md               # Histórico de progresso e estado atual
    ├── escopo.md                   # Roadmap e fases do produto
    ├── estrutura.md                # Arquitetura de pastas e responsabilidades
    ├── guia-plugins.md             # Especificação para criação de plugins
    └── mapa-interface.md           # Mapa esquemático de botões e modais da UI
```
