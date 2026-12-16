# Estrutura de Arquivos — Meu Painel v1.0.0

```text
meu-painel/
├── main.go                     # Ponto de entrada, servidor HTTPS, rotas API e //go:embed
├── go.mod                      # Dependências Go (gorilla/websocket, creack/pty, etc.)
├── .gitignore                  # Ignora binário compilado (meu-painel) e pacotes (*.zip, *.deb)
├── documentacao/               # Documentação técnica e checkpoints do projeto
│   ├── checkpoint.md
│   ├── escopo.md
│   ├── estrutura.md
│   └── guia-plugins.md
├── home/                       # Frontend principal embutido no binário Go
│   ├── index.html
│   ├── login.html
│   ├── css/
│   ├── js/
│   ├── ui/                     # Componentes base (sidebar, terminal)
│   └── cards/                  # Cards nativos (cpu, memoria, sistema, logs)
│       └── logs/
│           ├── logs.go         # Backend SSE do journalctl
│           ├── logs.html
│           ├── logs.css
│           └── logs.js
└── plugins/                    # Sistema extensível de plugins externos (.zip)
    └── cards/
        ├── rede/
        ├── maquinas/
        ├── firewall/
        ├── bdados/
        ├── shares/
        ├── docker/
        ├── webserver/          # v4 (Nginx, Apache2, OpenLiteSpeed, Lighttpd)
        └── discos/             # v2 (lsblk, mount, umount, mkfs, swap, /etc/fstab)
```

## Diretórios de Runtime no Debian 13
- `/etc/ssl/meu-painel/` — Certificados TLS autoassinados do painel.
- `/var/lib/meu-painel/` — Configurações persistentes, layout do grid e credenciais.
