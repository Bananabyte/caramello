# Meu Painel — Escopo do Projeto (v1.0.0)

## 1. Visão Geral
O **Meu Painel** é um painel administrativo web leve, modular e autocontido para servidores Linux (com foco em Debian/Ubuntu e derivados), compilado em **Go puro** com interface web em **HTML5, CSS3 e JavaScript ES Modules** sem frameworks pesados ou dependências externas em tempo de execução.

## 2. Princípios Arquiteturais
- **Binário Único Autocontido:** Backend e UI base (`system/ui`) embutidos via `//go:embed`.
- **Arquitetura de Plugins Isolados:** Cada funcionalidade de infraestrutura opera como um card independente em `plugins/cards/<id>/` com `manifest.json`, `<id>.html`, `<id>.css`, `<id>.js` e `scripts/*.sh`.
- **Segurança por Padrão (Zero Trust Local):**
  - HTTPS obrigatório (certificado ECDSA P-256 autoassinado gerado no primeiro boot ou certificado customizado).
  - Multi-usuário com 3 perfis RBAC (`admin`, `operador`, `leitor`).
  - Proteção CSRF por sessão, cabeçalhos OWASP (`CSP`, `X-Frame-Options: DENY`, `nosniff`), bloqueio automático de força bruta por IP, allowlist CIDR e expiração por inatividade.
  - Ponte de Sistema (`System Bridge`) com whitelist de scripts, higienização de parâmetros `PARAM_*` e log de auditoria em `/var/log/meu-painel-audit.log`.
- **Zero HTML em Strings JS:** Toda renderização dinâmica utiliza `<template>` e `cloneNode(true)`.

## 3. Fases de Desenvolvimento

### Fase 1 — Núcleo & Segurança Base (Concluída)
- [x] Servidor HTTPS em Go (`main.go`, `config/tls.go`, `system/server.go`).
- [x] Autenticação com hash `bcrypt`, cookie `HttpOnly; Secure; SameSite=Strict` e token CSRF.
- [x] Carregamento dinâmico de cards e personalização de layout (`metricas`, `infra`, `ocultos`).
- [x] Terminal Web integrado (`system/ui/terminal`) e Sidebar responsiva.

### Fase 2 — Cards Nativos & Ponte de Sistema (Concluída)
- [x] Cards nativos embutidos: `cpu`, `memoria`, `sistema`, `logs`.
- [x] Ponte de Sistema (`system/bridge.go`): execução segura de scripts declarados no `manifest.json`, leitura restrita de arquivos e verificação de dependências (`system/deps.go`).
- [x] Instalador e removedor de plugins `.zip` via interface web (`system/plugins.go`) com bloqueio contra Zip Slip.

### Fase 3 — Cards Oficiais de Infraestrutura (Concluída)
- [x] `usuarios`: Gerenciamento de usuários e grupos Linux (`/etc/passwd`, `/etc/group`).
- [x] `bancos`: Gerenciamento de MariaDB/MySQL, PostgreSQL e Redis.
- [x] `shares` (v4): Compartilhamentos Samba e NFS com edição de permissões, dropdown de usuários/grupos Linux e `chown`.
- [x] `rede` (v3): Interfaces de rede com status via kernel + `nmcli`, proteção da interface do painel, IP estático/DHCP/Gateway e autodiscover Wi-Fi.
- [x] `maquinas` (v2): Descoberta de hosts na rede local (`arp-scan` / ping) em layout condensado de 2 linhas.
- [x] `webserver` (v4): Gerenciamento de Nginx, Apache2, OpenLiteSpeed e Lighttpd (portas, vhosts, proxy reverso, SSL, PHP-FPM isolado e logs).
- [x] `firewall` & `discos`: Gerenciamento de regras UFW/firewalld e partições/montagens.

### Fase 3.5 — Novos Plugins & Padronização Visual (Concluída)
- [x] `docker` (v8): Gerenciamento de containers e stacks Docker Compose com templates prontos, logs e `prune`.
- [x] `cron` (v2): Agendador visual de tarefas `crontab` com ativação/pausa e frequências rápidas.
- [x] `ia` (v3): Instalação e gerenciamento de Ollama (incluindo `OLLAMA_HOST=0.0.0.0` via override `systemd`) e Llama.cpp com detecção de GPU NVIDIA.
- [x] `backups` (v3): Rotinas de backup `.tar.gz` (diretórios + dumps MySQL/PostgreSQL), retenção local e sincronização remota via `rclone`.
- [x] `smart` (v4): Monitoramento S.M.A.R.T. (`smartmontools`) com temperatura, horas de uso, autotestes e fallback para VMs.
- [x] `virtualbox` (v3): Criação e gerenciamento de VMs VirtualBox (vCPU, RAM, disco VDI, Bridge/NAT, ISO, snapshots, pass-through USB e repositório oficial Oracle).
- [x] Padronização global de layout: cabeçalho limpo com apenas botão de atualização e ações principais fixadas no rodapé inferior direito.

### Fase 3.6 — Segurança Avançada, RBAC & Auditoria (Concluída)
- [x] Multi-usuário do painel em `config.json` com migração automática do `senha_hash` legado para `admin`.
- [x] Controle de acesso por perfil: `admin` (total), `operador` (operação sem Terminal/Plugins/Config) e `leitor` (somente leitura).
- [x] Políticas de defesa configuráveis pela UI: tentativas máximas de login, tempo de banimento por IP, expiração por inatividade, allowlist de IPs/CIDRs e trava do Terminal Web.
- [x] Modal **Segurança, Acesso & Auditoria** no cabeçalho superior com 4 abas e filtro em tempo real de `/var/log/meu-painel-audit.log`.

### Fase 4 — Empacotamento `.deb` & Distribuição (Próxima Etapa)
- [ ] Revisão final dos cards `firewall` e `discos` no padrão visual consolidado.
- [ ] Criação da pasta `packaging/` (`meu-painel.service`, `nfpm.yaml`, `postinst`, `prerm`, `postrm`, `build-deb.sh`).
- [ ] Geração dos pacotes `.deb` (`amd64` e `arm64`) e publicação no GitHub Releases.

### Roadmap Futuro (Pós-v1.0.0)
- [ ] `guest-vm`: Plugin/modo para gerenciamento interno de VM convidada via VirtualBox Guest Additions (`VBoxControl`, montagem `vboxsf` e `timesync`).
- [ ] `systemd` & `wireguard`: Plugins adicionais de serviços e VPN.
