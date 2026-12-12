# Estrutura de Arquivos — Meu Painel v0.8.1

Abaixo está o mapa real da aplicação, com todas as pastas e arquivos já implementados.

```text
meu-painel/
│
├── go.mod                          # Módulo Go (go 1.22)
├── go.sum                          # Checksums de dependências
├── main.go                         # HTTP Server, embed do frontend e rotas
│
├── dist/                           # FRONTEND (embutido via //go:embed all:dist)
│   │
│   ├── index.html                  # Shell vazio (2 grids: .metricas-grid e .infra-grid)
│   │
│   ├── css/
│   │   └── global.css              # Reset, variáveis, layout, cards, terminal, logs, modais, form e scrollbar
│   │
│   ├── js/                         # Lógica de frontend (ES Modules)
│   │   ├── main.js                 # Maestro: busca HTMLs, fetch na API, distribui
│   │   ├── terminal.js             # Modal de terminal web (streaming + MOTD + histórico + aviso de fim)
│   │   │
│   │   └── cards/                  # Um arquivo JS para cada card
│   │       ├── cpu.js
│   │       ├── memoria.js
│   │       ├── sistema.js
│   │       ├── discos.js
│   │       ├── shares.js           # Leitura Samba/NFS + Ações (CRUD shares, NFS, Workgroup, Serviços, Permissões)
│   │       ├── usuarios.js         # Leitura e Ações (CRUD Usuários e Grupos, Add/Rem Membros, Senhas, Bloqueios)
│   │       ├── rede.js             # Leitura de interfaces + Verificação de nmcli para gerenciamento
│   │       ├── maquinas.js         # Leitura + Auto-Scan (60s) com ícones e status Online/Offline
│   │       ├── bancos.js
│   │       ├── webservers.js
│   │       ├── firewall.js         # Leitura + Ações UFW/Firewalld
│   │       └── logs.js             # EventSource (SSE), filtro, pausa e colapsar card
│   │
│   ├── html/                       # Templates puros em HTML (Zero HTML no JS)
│   │   ├── sidebar.html            # Menu lateral retrátil (só ícones por padrão)
│   │   ├── terminal-modal.html
│   │   │
│   │   └── cards/
│   │       ├── cpu.html
│   │       ├── memoria.html
│   │       ├── sistema.html
│   │       ├── discos.html
│   │       ├── shares.html         # Card + Modais (Shares, Browse, Permissões, Workgroup, NFS)
│   │       ├── usuarios.html       # Card + Modais (Novo Usuário, Novo Grupo, Gerenciar Membros/Senhas)
│   │       ├── rede.html           # Card + Template de Interface
│   │       ├── maquinas.html       # Card + Botão de Scan + Template com Ícone
│   │       ├── bancos.html
│   │       ├── webservers.html
│   │       ├── firewall.html       # Card + Modal de Gerenciamento de Regras
│   │       └── logs.html
│   │
│   └── fontawesome/                # FontAwesome Free (local, sem CDN)
│       ├── css/
│       │   └── all.min.css
│       └── webfonts/
│
└── interno/                        # BACKEND (Pacotes Go independentes)
    │
    ├── cpu/                        # Lê /proc/stat, /proc/cpuinfo e processos
    │   └── cpu.go
    │
    ├── memoria/                    # Lê /proc/meminfo e memória de cada processo
    │   └── memoria.go
    │
    ├── sistema/                    # Hostname, IP, SO, BIOS, Temperatura
    │   ├── sistema.go
    │   └── metricas.go             # ⚠️ CÓDIGO LEGADO (Duplicado e não chamado)
    │
    ├── discos/                     # Discos, Partições, Uso, Throughput
    │   └── discos.go
    │
    ├── shares/                     # Samba e NFS
    │   ├── shares.go               # Leitura + CRUD Samba + Workgroup + Start/Stop + Permissões
    │   ├── nfs.go                  # Leitura + CRUD NFS + Start/Stop NFS
    │   ├── browse.go               # Navegação de pastas para o modal
    │   └── usuarios.go             # Gerenciamento de usuários do Samba (pdbedit/smbpasswd)
    │
    ├── usuarios/                   # Identidades do Sistema
    │   ├── usuarios.go             # CRUD de usuários Linux (Sudo, Senhas, Expiração, Bloqueio, Reset)
    │   └── grupos.go               # CRUD de grupos e membros (filtra sudo/sambashare)
    │
    ├── rede/                       # Interfaces, IP, MAC, Throughput, Verificação de nmcli
    │   └── rede.go
    │
    ├── maquinas/                   # Tabela ARP, Scan Ativo (arp-scan), Cache e Status
    │   └── maquinas.go
    │
    ├── bancos/                     # MariaDB, MySQL, PostgreSQL, MongoDB, Redis
    │   └── bancos.go
    │
    ├── webservers/                 # Nginx, Apache, OpenLiteSpeed, Caddy, etc.
    │   └── webservers.go
    │
    ├── firewall/                   # UFW e Firewalld
    │   ├── firewall.go             # Leitura (regras com nível e direção)
    │   └── gerenciar.go            # Ações (adicionar/remover/editar regras)
    │
    ├── logs/                       # SSE handler para journalctl ou tail -f
    │   └── logs.go
    │
    └── terminal/                   # Execução de comandos via stream
        └── terminal.go