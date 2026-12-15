# Meu Painel — Estrutura de Diretórios e Arquivos

```text
meu-painel/
├── main.go                          # Ponto de entrada, embed de UI/cards e inicialização HTTPS
├── go.mod / go.sum                  # Módulo Go (única dependência externa: golang.org/x/crypto)
├── config.json                      # Estado persistente (porta, usuários RBAC, políticas de defesa, layout) [0600]
├── cert.pem / key.pem               # Certificado TLS ECDSA P-256 gerado automaticamente [0600 na chave]
│
├── config/
│   ├── config.go                    # Persistência de config.json, CRUD de usuários, políticas e migração
│   ├── auth.go                      # Sessões, CSRF, rate limit por IP, allowlist CIDR e middleware RBAC
│   └── tls.go                       # Geração automática de certificado autoassinado
│
├── system/
│   ├── server.go                    # Roteador HTTP/HTTPS, endpoints de auth, segurança, auditoria e bridge
│   ├── bridge.go                    # Execução segura de scripts PARAM_* e leitura de arquivos permitidos
│   ├── plugins.go                   # Catálogo dinâmico, validação de manifest.json e extração segura de .zip
│   ├── deps.go                      # Detecção de binários instalados no servidor
│   ├── cache.go                     # Cache em memória com TTL e invalidação por prefixo
│   ├── audit.go                     # Gravação e consulta de eventos em /var/log/meu-painel-audit.log
│   └── ui/
│       ├── index.html               # Shell principal, grids, modais de Layout, Plugins e Segurança (4 abas)
│       ├── login.html               # Tela de autenticação (Usuário + Senha)
│       ├── base.css                 # Variáveis globais, tema escuro, grids, tabelas, modais e abas de segurança
│       ├── login.css                # Estilos exclusivos da tela de login
│       ├── app.js                   # SDK window.Painel, montagem de cards, RBAC na UI e modais globais
│       ├── login.js                 # Lógica de autenticação e gravação de token CSRF
│       ├── fontawesome/             # Ícones locais (offline-first)
│       ├── sidebar/                 # Navegação lateral retrátil
│       └── terminal/                # Terminal Web administrativo integrado
│
├── home/cards/                      # Cards nativos embutidos no binário
│   ├── cpu/
│   ├── memoria/
│   ├── sistema/
│   └── logs/
│
├── plugins/cards/                   # Plugins modulares em disco (instaláveis via .zip)
│   ├── usuarios/                    # Usuários e grupos Linux
│   ├── bancos/                      # MariaDB/MySQL, PostgreSQL e Redis
│   ├── shares/                      # Samba e NFS (v4)
│   ├── rede/                        # Interfaces Ethernet/Wi-Fi, IP, Gateway e DNS (v3)
│   ├── maquinas/                    # Scanner de hosts na rede local (v2)
│   ├── webserver/                   # Nginx, Apache2, OpenLiteSpeed e Lighttpd (v4)
│   ├── firewall/                    # Regras UFW / firewalld
│   ├── discos/                      # Discos e pontos de montagem
│   ├── docker/                      # Containers e stacks Docker Compose (v8)
│   ├── cron/                        # Tarefas agendadas crontab (v2)
│   ├── ia/                          # Ollama (com OLLAMA_HOST) e Llama.cpp (v3)
│   ├── backups/                     # Rotinas .tar.gz, dumps SQL e nuvem via rclone (v3)
│   ├── smart/                       # Saúde de discos S.M.A.R.T. (v4)
│   └── virtualbox/                  # Criação e gestão de VMs VirtualBox (v3)
│
└── documentacao/                    # Documentação oficial do projeto
    ├── escopo.md
    ├── estrutura.md
    ├── checkpoint.md
    └── guia-plugins.md
```

## Diretórios de Runtime no Servidor
- `/var/log/meu-painel-audit.log`: Log imutável de auditoria (fallback para `./meu-painel-audit.log` sem root).
- `/opt/meu-painel-stacks/<stack>/docker-compose.yml`: Stacks gerenciadas pelo plugin `docker`.
- `/etc/meu-painel/backups/` e `/var/backups/meu-painel/`: Configurações de rotinas e arquivos `.tar.gz` do plugin `backups`.
- `/etc/systemd/system/ollama.service.d/override.conf`: Configuração de rede (`OLLAMA_HOST`) aplicada pelo plugin `ia`.
- `/var/www/<servidor>/`: Document roots isolados (`nginx`, `apache2`, `lighttpd`) criados pelo plugin `webserver`.
