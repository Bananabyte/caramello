# Estrutura de Diretórios — Meu Painel v1.0.0

```text
meu-painel/
├── go.mod
├── go.sum
├── main.go
├── config/
│   └── config.go               # Configurações do servidor, portas, caminhos e sessão
├── system/
│   ├── bridge.go               # Ponte segura de execução de scripts (PARAM_*) e leitura de arquivos
│   ├── deps.go                 # Verificação de binários e pacotes instalados no sistema
│   ├── plugins.go              # Carregamento, validação de manifest.json e extração de .zip
│   └── terminal.go             # Backend do Terminal Web integrado
├── web/
│   ├── index.html              # Shell principal da aplicação e modais globais
│   ├── css/
│   │   └── style.css           # Tema escuro, variáveis CSS (--bg-*, --text-*, --success, etc.)
│   └── js/
│       ├── app.js              # Roteamento de cards, grid, autenticação e API Painel.*
│       └── terminal.js         # Controlador do modal de Terminal Web
├── plugins/
│   └── cards/
│       ├── monitor/            # Monitoramento de hardware e processos
│       ├── usuarios/           # Usuários e grupos Linux
│       ├── bdados/             # MariaDB / MySQL e PostgreSQL
│       ├── webserver/          # Nginx, Apache2, OpenLiteSpeed e Lighttpd
│       ├── firewall/           # UFW / nftables
│       ├── discos/             # Partições, pontos de montagem e uso de disco
│       ├── maquinas/           # Descoberta de hosts na rede local (arp-scan)
│       ├── virtualbox/         # Máquinas Virtuais VirtualBox (VMs, Snapshots, USB)
│       ├── rede/               # Interfaces, IPv4, Gateway, DNS, Wi-Fi, VLAN e Bridge
│       ├── shares/             # Compartilhamentos Samba (SMB) e NFS
│       ├── docker/             # Containers Docker e Stacks Docker Compose
│       ├── cron/               # Tarefas agendadas (crontab)
│       ├── ia/                 # IA Local (Ollama + Llama.cpp)
│       ├── backups/            # Rotinas de backup local + envio remoto via rclone
│       └── smart/              # Saúde dos discos (S.M.A.R.T.)
└── documentacao/
    ├── escopo.md
    ├── estrutura.md
    ├── checkpoint.md
    └── guia-plugins.md
```

## Diretórios de Runtime no Servidor
- `/opt/meu-painel-stacks/<stack>/docker-compose.yml`: Projetos Docker Compose gerenciados pelo card `docker`.
- `/etc/meu-painel/backups/`: Configurações JSON das rotinas de backup do card `backups`.
- `/var/backups/meu-painel/`: Arquivos compactados `.tar.gz` gerados localmente antes/depois da sincronização `rclone`.
- `/etc/systemd/system/ollama.service.d/override.conf`: Override de ambiente (`OLLAMA_HOST`) gerenciado pelo card `ia`.
- `/var/www/<servidor>/`: Diretórios raiz isolados (`nginx`, `apache2`, `lighttpd`) criados pelo plugin `webserver`.
