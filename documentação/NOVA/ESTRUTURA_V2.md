# Estrutura de Arquivos — Meu Painel v1.0.0

Mapa oficial da arquitetura orientada a componentes verticais, núcleo seguro e plugins instaláveis.

```text
meu-painel/
│
├── go.mod                          # Módulo Go (go 1.22+)
├── go.sum                          # Checksums de dependências
├── main.go                         # Ponto de entrada: inicializa config, TLS, auth e servidor
├── .gitignore                      # Ignora config.json, *.pem, binário compilado e plugins externos
│
├── documentação/                   # Documentação viva do projeto
│   ├── escopo.md
│   ├── checkpoint.md
│   └── estrutura.md
│
├── config/                         # Segurança, Autenticação e Estado Persistente
│   ├── config.go                   # Lê/grava config.json (ordem dos cards, cards ativos, porta)
│   ├── auth.go                     # Login (bcrypt/PAM), sessões HttpOnly, anti-brute-force e CSRF
│   └── tls.go                      # Geração automática de cert.pem e key.pem (ECDSA P-256)
│
├── system/                         # Núcleo do Sistema, Ponte Segura e UI Base
│   ├── server.go                   # Servidor HTTPS, middlewares (Auth, CSRF, CSP) e rotas da API
│   ├── bridge.go                   # Ponte de Sistema: execução segura de scripts (.sh) e leitura allowlist
│   ├── plugins.go                  # Auto-descoberta de manifest.json e instalador seguro de .zip (Anti-Zip Slip)
│   ├── cache.go                    # Cache em memória com TTL configurável
│   ├── dependencias.go             # Checa binários instalados (arp-scan, nmcli, ufw, mysql, etc.)
│   ├── audit.go                    # Log de auditoria para ações administrativas críticas
│   │
│   └── ui/                         # Esqueleto Global Mínimo (embutido via //go:embed)
│       ├── index.html              # Shell principal, grids dinâmicos e Modal de Personalizar Layout/Plugins
│       ├── login.html              # Tela de autenticação isolada
│       ├── reset.css               # APENAS variáveis (:root), reset, grids, modais base e scrollbar
│       ├── app.js                  # Maestro: carrega layout salvo, injeta HTML/CSS/JS dos cards e SDK Painel.*
│       │
│       ├── sidebar/                # Componente isolado do menu lateral
│       │   ├── sidebar.html
│       │   ├── sidebar.css
│       │   └── sidebar.js
│       │
│       ├── terminal/               # Componente isolado do Terminal Web
│       │   ├── terminal.html
│       │   ├── terminal.css        # Inclui .terminal-sucesso e .terminal-erro
│       │   ├── terminal.js
│       │   └── terminal.go
│       │
│       └── fontawesome/            # FontAwesome Free (local, sem CDN)
│           ├── css/all.min.css
│           └── webfonts/
│
├── home/                           # CARDS NATIVOS EMBUTIDOS (Core do Painel)
│   └── cards/
│       ├── cpu/                    # manifest.json, cpu.go, cpu.html, cpu.css, cpu.js
│       ├── memoria/                # manifest.json, memoria.go, memoria.html, memoria.css, memoria.js
│       ├── sistema/                # manifest.json, sistema.go, sistema.html, sistema.css, sistema.js
│       └── logs/                   # manifest.json, logs.go, logs.html, logs.css, logs.js
│
└── plugins/                        # PLUGINS EXTENSÍVEIS (Sem Go — instaláveis via .zip ou pré-embarcados)
    └── cards/
        ├── discos/                 # manifest.json, discos.html, discos.css, discos.js + scripts/*.sh
        ├── bancos/                 # manifest.json, bancos.html, bancos.css, bancos.js + scripts/*.sh
        ├── webservers/             # manifest.json, webservers.html, webservers.css, webservers.js + scripts/*.sh
        ├── rede/                   # manifest.json, rede.html, rede.css, rede.js + scripts/*.sh
        ├── maquinas/               # manifest.json, maquinas.html, maquinas.css, maquinas.js + scripts/*.sh
        ├── firewall/               # manifest.json, firewall.html, firewall.css, firewall.js + scripts/*.sh
        ├── shares/                 # manifest.json, shares.html, shares.css, shares.js + scripts/*.sh
        └── usuarios/               # manifest.json, usuarios.html, usuarios.css, usuarios.js + scripts/*.sh
```
