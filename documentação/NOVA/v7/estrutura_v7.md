# Estrutura de Diretórios — Meu Painel v1.0.0

## Árvore do Código-Fonte (`~/meu-painel/`)
```text
meu-painel/
├── main.go                     # Ponto de entrada e diretivas //go:embed
├── go.mod                      # Módulo Go (zero dependências externas)
├── config/
│   ├── auth.go                 # Sessões, senhas (bcrypt/hash), CSRF e bloqueio de IP
│   ├── config.go               # Persistência de configurações e layout do dashboard
│   └── tls.go                  # Geração e carregamento de certificados TLS
├── system/
│   ├── server.go               # Roteador HTTP/HTTPS (net/http Go 1.22+) e handlers API
│   ├── bridge.go               # Executor seguro de scripts com validação SHA-256 e env limpo
│   ├── integridade.go          # Cofre AES-256-GCM, chave mestra e blindagem root:root 0750
│   ├── plugins.go              # Catálogo de cards, instalador .zip (anti-Zip Slip) e remoção
│   ├── audit.go                # Gravador e leitor de logs de auditoria
│   ├── cache.go                # Cache em memória com TTL e invalidação por prefixo
│   └── dependencias.go         # Verificador de pacotes e binários do sistema
├── home/                       # Frontend embutido no binário (//go:embed)
│   └── cards/                  # Cards nativos (sistema, recursos, processos, logs, etc.)
├── plugins/
│   └── cards/                  # Plugins externos instalados em disco
│       ├── rede/
│       ├── usuarios/
│       ├── bdados/
│       ├── shares/
│       ├── firewall/
│       ├── maquinas/
│       ├── webserver/
│       └── discos/
└── documentacao/               # Documentação técnica e checkpoints
    ├── checkpoint.md
    ├── escopo.md
    ├── estrutura.md
    └── guia-plugins.md
```

## Diretórios de Runtime e Segurança no Servidor (Debian 13)
* `/opt/meu-painel/` — Diretório padrão de instalação em produção (binário + `plugins/`).
* `/etc/meu-painel/` — Arquivos de configuração (`config.json`, `usuarios.json`) e certificados TLS (`cert.pem`, `key.pem`).
* `/var/lib/meu-painel/` — Cofre criptográfico restrito ao `root` (`0700`):
  * `.chave_integridade` (`0600`) — Chave AES-256 de 32 bytes gerada via `crypto/rand`.
  * `integridade.enc` (`0600`) — Mapa de hashes SHA-256 dos scripts autenticado via AES-256-GCM.
* `/var/log/meu-painel-audit.log` — Trilha imutável de auditoria (`0600`).
