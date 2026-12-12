# Estrutura de Arquivos — Meu Painel v1.0.0

Mapa oficial da arquitetura orientada a componentes verticais, núcleo seguro e plugins instaláveis.
Legenda: `[OK]` = Concluído | `[PENDENTE]` = A implementar.

```text
meu-painel/
│
├── go.mod                          # [PENDENTE] Módulo Go (go 1.22+, golang.org/x/crypto)
├── go.sum                          # [OK] Checksums de dependências
├── main.go                         # [PENDENTE] Ponto de entrada: //go:embed, TLS, config, rotas e servidor
├── .gitignore                      # [PENDENTE] Ignora config.json, *.pem, binário compilado e plugins externos
│
├── documentação/                   # Documentação viva do projeto
│   ├── escopo.md                   # [OK] Escopo, segurança, contratos da API e roadmap
│   ├── checkpoint.md               # [OK] Regras invioláveis de código limpo
│   └── estrutura.md                # [OK] Mapa de arquivos e status atual
│
├── config/                         # Segurança, Autenticação e Estado Persistente
│   ├── config.go                   # [OK] Lê/grava config.json (ordem dos cards, cards ativos, porta)
│   ├── auth.go                     # [OK] Login bcrypt, sessões HttpOnly, anti-brute-force, CSRF e CSP
│   └── tls.go                      # [OK] Geração automática de cert.pem e key.pem (ECDSA P-256)
│
├── system/                         # Núcleo do Sistema, Ponte Segura e UI Base
│   ├── server.go                   # [OK] Servidor HTTPS, rotas da API e estáticos de UI/Cards
│   ├── bridge.go                   # [OK] Ponte de Sistema: execução segura de scripts (.sh/.py) e leitura allowlist
│   ├── plugins.go                  # [OK] Auto-descoberta de manifest.json e instalador seguro de .zip (Anti-Zip Slip)
│   ├── cache.go                    # [OK] Cache em memória com TTL configurável
│   ├── dependencias.go             # [OK] Checa binários instalados (arp-scan, nmcli, ufw, mysql, etc.)
│   ├── audit.go                    # [OK] Log de auditoria para ações administrativas críticas
│   │
│   └── ui/                         # Esqueleto Global Mínimo (embutido via //go:embed)
│       ├── index.html              # [OK] Shell principal, grids dinâmicos e Modais de Layout/Plugins
│       ├── login.html              # [OK] Tela de autenticação isolada
│       ├── login.css               # [OK] Estilos exclusivos da tela de login
│       ├── login.js                # [OK] Lógica de autenticação e armazenamento do CSRF token
│       ├── reset.css               # [OK] Variáveis (:root), reset, grids, modais base e scrollbar
│       ├── app.js                  # [OK] Maestro: carrega layout salvo, injeta HTML/CSS/JS dos cards e SDK Painel.*
│       │
│       ├── sidebar/                # Componente isolado do menu lateral
│       │   ├── sidebar.html        # [PENDENTE]
│       │   ├── sidebar.css         # [PENDENTE]
│       │   └── sidebar.js          # [PENDENTE] Exporta iniciarSidebar()
│       │
│       ├── terminal/               # Componente isolado do Terminal Web
│       │   ├── terminal.html       # [PENDENTE]
│       │   ├── terminal.css        # [PENDENTE] Inclui .terminal-sucesso e .terminal-erro
│       │   ├── terminal.js         # [PENDENTE] Exporta iniciarTerminal()
│       │   └── terminal.go         # [PENDENTE] Handler backend de execução de comandos do terminal
│       │
│       └── fontawesome/            # FontAwesome Free (local, sem CDN)
│           ├── css/all.min.css     # [OK]
│           └── webfonts/           # [OK]
│
├── home/                           # CARDS NATIVOS EMBUTIDOS (Core do Painel)
│   └── cards/
│       ├── cpu/                    # [PENDENTE] manifest.json, cpu.go, cpu.html, cpu.css, cpu.js
│       ├── memoria/                # [PENDENTE] manifest.json, memoria.go, memoria.html, memoria.css, memoria.js
│       ├── sistema/                # [PENDENTE] manifest.json, sistema.go, sistema.html, sistema.css, sistema.js
│       └── logs/                   # [PENDENTE] manifest.json, logs.go, logs.html, logs.css, logs.js
│
└── plugins/                        # PLUGINS EXTENSÍVEIS (Sem Go — instaláveis via .zip ou pré-embarcados)
    └── cards/
        ├── discos/                 # [PENDENTE] manifest.json, discos.html, discos.css, discos.js + scripts/*.sh
        ├── bancos/                 # [PENDENTE] manifest.json, bancos.html, bancos.css, bancos.js + scripts/*.sh
        ├── webservers/             # [PENDENTE] manifest.json, webservers.html, webservers.css, webservers.js + scripts/*.sh
        ├── rede/                   # [PENDENTE] manifest.json, rede.html, rede.css, rede.js + scripts/*.sh
        ├── maquinas/               # [PENDENTE] manifest.json, maquinas.html, maquinas.css, maquinas.js + scripts/*.sh
        ├── firewall/               # [PENDENTE] manifest.json, firewall.html, firewall.css, firewall.js + scripts/*.sh
        ├── shares/                 # [PENDENTE] manifest.json, shares.html, shares.css, shares.js + scripts/*.sh
        └── usuarios/               # [PENDENTE] manifest.json, usuarios.html, usuarios.css, usuarios.js + scripts/*.sh
```
