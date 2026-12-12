# Estrutura de Diretórios e Arquivos: Meu Painel v1.0.0

```text
meu-painel/
├── main.go                     # Ponto de entrada, inicialização HTTPS e rotas HTTP/WS
├── go.mod                      # Módulo Go (sem dependências pesadas desnecessárias)
├── go.sum                      # Checksums das dependências Go
├── config.json                 # Porta HTTPS, caminhos de certificados e preferências
├── cert.pem                    # Certificado TLS autoassinado (gerado no 1º boot)
├── key.pem                     # Chave privada TLS (gerada no 1º boot)
│
├── config/                     # Configurações, sessão e autenticação
│   ├── auth.go                 # Login PAM/shadow, rate limit e cookies HttpOnly
│   └── config.go               # Leitura e persistência de config.json
│
├── system/                     # Núcleo de integração com o Sistema Operacional
│   ├── bridge.go               # Ponte POST /api/system/exec (whitelist + PARAM_*)
│   ├── cache.go                # Cache em memória de curto prazo para leituras
│   ├── deps.go                 # Verificador de binários instalados no SO
│   ├── plugins.go              # Instalador (.zip), ativação, ordenação e manifestos
│   └── terminal.go             # Terminal interativo PTY via WebSocket
│
├── home/                       # Interface Web Estática (Frontend Vanilla)
│   ├── index.html              # Estrutura base do dashboard, sidebar e modais
│   ├── login.html              # Tela de autenticação isolada
│   ├── reset.css               # Variáveis :root (cores, fontes, raios) e reset global
│   ├── style.css               # Layout responsivo, grids, cards, badges e modais
│   ├── login.css               # Estilos exclusivos da tela de login
│   ├── app.js                  # Orquestrador do painel, carregamento de cards e API
│   ├── sidebar.js              # Controle do menu lateral e navegação
│   ├── terminal.js             # Cliente WebSocket do Terminal Web integrado
│   └── login.js                # Lógica de autenticação da tela de login
│
├── plugins/                    # Módulos de Cards (Nativos e Instaláveis)
│   ├── estado.json             # Estado ativo/inativo e ordem personalizada dos cards
│   └── cards/
│       ├── cpu/                # [OK] Card Nativo — Monitoramento de CPU
│       ├── memoria/            # [OK] Card Nativo — Memória RAM e Swap
│       ├── sistema/            # [OK] Card Nativo — Informações do Sistema e Energia
│       ├── logs/               # [OK] Card Nativo — Logs do Systemd (journalctl)
│       ├── discos/             # [OK] Plugin — Discos, Partições, Formatação e fstab
│       ├── rede/               # [OK] Plugin — Interfaces, IP, Gateway, DNS, VLAN/Bridge
│       ├── firewall/           # [OK] Plugin — Regras e Status UFW / Firewalld
│       ├── usuarios/           # [OK - REVISADO] Plugin — Usuários, Grupos Linux, Sudo e Senhas
│       ├── bancos/             # [OK - REVISADO] Plugin — MariaDB, PostgreSQL e Redis
│       ├── webservers/         # [OK - REVISADO] Plugin — Nginx, Apache2, Lighttpd e OpenLiteSpeed
│       ├── maquinas/           # [OK] Plugin — Descoberta de Máquinas na Rede (arp-scan)
│       └── shares/             # [OK] Plugin — Compartilhamentos Samba e NFS
│
└── documentação/               # Documentação oficial do projeto
    ├── escopo.md               # Escopo funcional, arquitetura e roadmap por fases
    ├── estrutura.md            # Árvore de diretórios e status dos módulos
    ├── checkpoint.md           # Regras arquiteturais invioláveis e padrões de código
    └── guia-plugins.md         # Especificação técnica para criação de plugins
```

## Anatomia Padrão de um Card / Plugin
Todo diretório dentro de `plugins/cards/<id>/` segue obrigatoriamente esta estrutura autocontida:

```text
plugins/cards/<id>/
├── manifest.json               # Metadados, grupo, dependências e whitelist de scripts
├── <id>.html                   # Marcação do <article class="card card-<id>"> e <template>
├── <id>.css                    # Estilos 100% escopados em .card-<id> usando var(--*)
├── <id>.js                     # Módulo ES exportando iniciarCard(elementoCard, Painel)
└── scripts/                    # Scripts executáveis (chmod 755) via Ponte de Sistema
    ├── listar.sh               # Coleta de dados em JSON
    └── <acao>.sh               # Ações administrativas recebendo PARAM_*
```
