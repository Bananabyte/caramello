# Estrutura de Arquivos e Diretórios — Meu Painel

**Versão:** 1.0.0 / 1.1.0-dev

---

## 1. Estrutura do Repositório (Desenvolvimento)

```text
meu-painel/
├── main.go                          # Ponto de entrada, embed de UI/cards nativos e boot HTTPS
├── go.mod / go.sum                  # Módulo Go e dependência golang.org/x/crypto
├── config/
│   ├── auth.go                      # Usuários, hash bcrypt, sessões, RBAC e bloqueio de IP
│   ├── config.go                    # Persistência de configurações, layout e políticas de segurança
│   └── tls.go                       # Geração automática de certificado TLS autoassinado (ECDSA/RSA)
├── system/
│   ├── server.go                    # Rotas HTTP/REST, middleware CSP/CSRF e upload de plugins
│   ├── bridge.go                    # Executor seguro de scripts .sh (PARAM_*, timeout configurável, root check)
│   ├── integridade.go               # Cofre AES-256-GCM e validação de hashes SHA-256 dos scripts
│   ├── plugins.go                   # Catálogo dinâmico, extração segura de .zip (anti Zip-Slip)
│   ├── audit.go                     # Logger de auditoria imutável
│   ├── cache.go                     # Cache em memória com TTL para telemetria e dependências
│   ├── dependencias.go              # Verificador de binários instalados no Debian
│   └── ui/
│       ├── index.html               # Estrutura principal do dashboard
│       ├── login.html               # Tela de autenticação
│       ├── css/                     # Tema escuro, grid responsivo e componentes globais
│       ├── js/app.js                # Orquestrador frontend, grid, modais globais e objeto Painel
│       ├── sidebar/                 # Menu lateral de navegação e ações administrativas
│       └── terminal/                # Terminal web administrativo interativo
├── home/
│   └── cards/                       # Cards nativos embutidos no binário via //go:embed
│       ├── cpu/                     # Telemetria de processador e top processos
│       ├── memoria/                 # Uso de RAM, cache e SWAP
│       ├── sistema/                 # Hostname, kernel, uptime e sensores térmicos
│       └── logs/                    # Streaming SSE do journalctl + exportação .txt
├── plugins/
│   └── cards/                       # Plugins externos (4 no .deb + 11 avulsos via .zip)
│       ├── rede/                    # Interfaces, IP estático/DHCP, VLAN/Bridge e Wi-Fi
│       ├── usuarios/                # Gestão de contas Linux, grupos e privilégios sudo
│       ├── discos/                  # Discos, partições, fstab (UUID), SWAP e formatação segura
│       ├── firewall/                # Regras UFW / firewalld / nftables
│       ├── webserver/               # Nginx, Apache2, OpenLiteSpeed e Lighttpd (proxy + SSL)
│       ├── bancos/                  # MariaDB / MySQL e PostgreSQL
│       ├── shares/                  # Compartilhamentos Samba e NFS
│       ├── maquinas/                # Máquinas virtuais KVM/QEMU e VirtualBox
│       ├── virtualbox/              # Controle dedicado Oracle VirtualBox
│       ├── docker/                  # Containers, imagens e status Docker
│       ├── smart/                   # Saúde S.M.A.R.T. e temperatura de discos
│       ├── cron/                    # Tarefas agendadas crontab
│       ├── backups/                 # Rotinas de backup e compressão
│       ├── ia/                      # Gerenciamento de serviço e modelos Ollama
│       └── assistente-ia/           # Chat multi-provedor (Ollama, Gemini, DeepSeek/Groq) com manual UI
├── deploy/
│   ├── meu-painel.service           # Unit oficial systemd
│   ├── empacotar-deb.sh             # Script de build do pacote meu-painel_1.0.0_amd64.deb
│   └── empacotar-plugins.sh         # Script de build dos .zip avulsos + SHA256SUMS.txt
└── documentacao/
    ├── checkpoint.md                # Histórico de progresso e regras consolidadas
    ├── escopo.md                    # Visão geral e roadmap das Fases 1 a 5
    ├── estrutura.md                 # Mapa de diretórios de código e runtime
    ├── guia-plugins.md              # Manual técnico de desenvolvimento de plugins
    └── mapa-interface.md            # Mapa esquemático extraído do HTML real dos cards
```

---

## 2. Diretórios de Runtime no Servidor (Produção via `.deb`)

```text
/opt/meu-painel/                     # Diretório de trabalho do serviço systemd
├── meu-painel                       # Binário Go compilado estaticamente
└── plugins/cards/                   # Plugins instalados (dono root:root, scripts 0750)

/etc/meu-painel/                     # Configurações persistentes (config.json, usuarios.json)
/etc/ssl/meu-painel/                 # Certificado TLS (cert.pem) e chave privada (key.pem)
/var/lib/meu-painel/                 # Cofre criptográfico (.chave_integridade + integridade.enc)
/var/log/meu-painel-audit.log        # Registro de auditoria de segurança e ações administrativas
/etc/systemd/system/meu-painel.service
```

---

## 3. Estrutura Planejada para Conclusão da Fase 5 (`v1.1.0`)

* `system/ui/i18n.js` + `system/ui/i18n/pt-BR.json` + `system/ui/i18n/en-US.json`: Motor leve e dicionários de tradução do frontend.
