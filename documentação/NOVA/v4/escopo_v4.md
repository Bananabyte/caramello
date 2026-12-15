# Escopo do Projeto — Meu Painel v1.0.0

## Visão Geral
Painel web administrativo leve, autocontido e modular para servidores Linux (Debian/Ubuntu e derivados), construído com backend em **Go** (binário único sem dependências externas de runtime) e frontend em **HTML5, CSS3 e JavaScript ES Modules** puros.

## Fases de Desenvolvimento

### Fase 1 — Núcleo Backend & Segurança (Concluída)
- Estrutura inicial Go (`go.mod`, `config/`, `system/`, `main.go`).
- Autenticação por sessão, modal de perfil e alteração de senha na UI principal.
- Ponte de Sistema (`system/bridge.go`) com whitelist de scripts por plugin (`manifest.json`), leitura segura de arquivos autorizados e passagem sanitizada via variáveis de ambiente `PARAM_*`.
- Terminal Web integrado para execução controlada de comandos administrativos.
- Gerenciador dinâmico de plugins (instalação via `.zip`, ativação, desativação e remoção).

### Fase 2 — Plugins Administrativos Base (Concluída)
- `usuarios`: Gerenciamento de contas Linux (`/etc/passwd`), grupos, senhas e chaves SSH.
- `bdados`: Gerenciamento de bancos de dados e usuários (MariaDB/MySQL e PostgreSQL).
- `webserver`: Gerenciamento de servidores web instalados (Nginx, Apache2, OpenLiteSpeed, Lighttpd) em diretórios isolados (`/var/www/<servidor>`), portas, Virtual Hosts, Proxy Reverso, SSL/HTTPS (Let's Encrypt e autoassinado), PHP-FPM (`--no-install-recommends`) e logs.
- `monitor`: Métricas em tempo real de CPU, memória, load average e processos.

### Fase 3 — Expansão de Plugins Extras (Concluída)
- `docker`: Gerenciamento de containers Docker, logs, limpeza (`prune`) e **Stacks Docker Compose** com templates prontos (Portainer, Open WebUI, n8n, Uptime Kuma, Whoami).
- `cron`: Agendamento visual de tarefas `crontab` com presets, edição e ativação/pausa.
- `ia`: Instalação e gerenciamento de **Ollama** (incluindo configuração de `OLLAMA_HOST=0.0.0.0` via override `systemd` e catálogo de modelos) e **Llama.cpp** (com detecção automática de GPU NVIDIA/CUDA).
- `backups`: Rotinas de backup local (`.tar.gz` de pastas + dumps MariaDB/PostgreSQL), agendamento via `cron`, política de retenção e envio remoto para nuvem via **`rclone`**.
- `smart`: Saúde dos discos (`smartmontools`), temperatura, horas de uso, atributos S.M.A.R.T., autotestes (`short`/`long`) e fallback seguro para discos virtualizados.
- `virtualbox`: Gerenciamento e configuração de VMs VirtualBox no host (`VBoxManage`) com detecção multi-usuário automática via `runuser`, inicialização headless, ACPI shutdown/reset/poweroff, ajuste de vCPU/RAM/Rede Bridge/VRDE, snapshots e pass-through de dispositivos USB (`usbattach`/`usbdetach`).

### Fase 3.5 — Padronização Visual & Refinamento de Infraestrutura (Concluída)
- Padronização visual de todos os cards: cabeçalho limpo apenas com botão de atualizar (`🔄`) e botões de ação alinhados no canto inferior direito (`flex: 1` + `margin-top: auto`).
- `shares`: Tabelas condensadas em duas linhas (nome em destaque + caminho rebaixado), modal de edição completo com dropdown automático de grupos (`/etc/group`) e usuários (`/etc/passwd` + `pdbedit -L`), `force group` e `chown` opcional.
- `rede`: Coluna de status com ícone de placa (`fa-ethernet`/`fa-wifi`) validado via `nmcli` + kernel (`ip link`/`ip addr`), proteção automática da interface em uso pelo painel, configuração de Gateway estático e autodiscover/conexão Wi-Fi.
- `maquinas`: Descoberta de dispositivos na rede local via `arp-scan` com layout condensado em 2 linhas (IP/hostname e MAC/fabricante), ícone de status à esquerda e teste de latência (`ping`).

### Fase 4 — Revisão Final & Empacotamento `.deb` (Próxima)
- Revisão dos cards restantes da fila (`firewall`, `discos`).
- Criação da unidade `systemd` (`meu-painel.service`), configuração `nfpm.yaml` e scripts de ciclo de vida (`postinst`, `prerm`, `postrm`) para gerar o pacote `.deb` oficial.

### Roadmap Futuro (Pós-v1.0.0)
- **Plugin Guest Additions / VM Convidada (`guest-vm`):** Detecção automática quando o painel roda dentro de uma VM VirtualBox (`systemd-detect-virt` = `oracle`), gerenciamento do agente `VBoxControl`, montagem de pastas compartilhadas do host (`mount -t vboxsf`) e sincronização de relógio.
