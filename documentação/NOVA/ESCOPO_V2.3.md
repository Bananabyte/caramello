# Escopo do Projeto: Meu Painel v1.0.0

## 1. Visão Geral
O **Meu Painel** é uma aplicação web leve, modular e autocontida desenvolvida em **Go + HTML/CSS/JavaScript puro (Vanilla ES Modules)**, projetada como alternativa moderna, rápida e sem dependências externas ao Cockpit do Linux. O sistema é empacotado em um único binário nativo Linux distribuído via pacote `.deb` para Debian/Ubuntu e derivados.

## 2. Arquitetura e Princípios Fundamentais
* **Zero Frameworks Externos:** Nenhum framework frontend (React, Vue, Tailwind, Bootstrap) ou biblioteca de terceiros é utilizado na interface. Apenas Font Awesome 6 (local/offline) e fontes do sistema.
* **Isolamento Absoluto (Modularidade Real):** O núcleo do sistema não conhece nenhum card específico. Cada card nativo ou plugin é um módulo autônomo composto por `.html`, `.css`, `.js` e scripts backend (`scripts/*.sh`).
* **Ponte de Sistema Segura (`POST /api/system/exec`):** Toda execução de comandos no sistema operacional passa por uma ponte central em Go com:
  * Validação estrita de whitelist por `manifest.json` (nunca recebe comandos arbitrários do frontend);
  * Sanitização anti-path-traversal (`filepath.Base`);
  * Passagem exclusiva de argumentos via variáveis de ambiente (`PARAM_*`, bloqueando injeção de shell);
  * Mascaramento automático de parâmetros sensíveis (`SENHA`, `PASSWORD`, `TOKEN`, `SECRET`, `KEY`) no log de auditoria (`/var/log/meu-painel/audit.log`).
* **Segurança de Transporte e Sessão:** HTTPS obrigatório com geração automática de certificado TLS autoassinado (`cert.pem`/`key.pem`), autenticação baseada em usuários reais do Linux (PAM / shadow), bloqueio por força bruta e tokens de sessão `HttpOnly` + `SameSite=Strict`.

## 3. Escopo Funcional por Fase

### Fase 1 — Núcleo e Infraestrutura Base [CONCLUÍDA 100%]
* Servidor HTTPS nativo em Go (`main.go`), configuração em `config.json` e roteamento estático/API.
* Autenticação PAM real do Linux (`config/auth.go`), controle de sessão, rate limit e tela de login isolada (`ui/login.html`).
* Ponte de execução segura (`system/bridge.go`), log de auditoria e verificador de dependências do SO (`system/deps.go`).
* Terminal Web completo via PTY + WebSocket (`system/terminal.go` e `ui/terminal.js`) com suporte a abertura pré-preenchida para instalação de pacotes (`Painel.abrirTerminalComComando`).
* Gerenciador de Plugins (`system/plugins.go`) com upload `.zip`, extração segura, ativação/desativação, reordenação e remoção.
* Shell principal (`ui/index.html`, `ui/app.js`, `ui/sidebar.js`, `ui/reset.css`) com tema escuro, grids dinâmicos (`#grid-metricas` e `#grid-infra`), barra lateral recolhível e modal de gerenciamento de plugins.

### Fase 2 — Cards Nativos de Monitoramento [CONCLUÍDA 100%]
* **`cpu`:** Uso total e por núcleo, carga média (load average 1m/5m/15m), frequência e temperatura.
* **`memoria`:** RAM total/usada/livre/cache, Swap e top processos consumidores de memória.
* **`sistema`:** Hostname, distro/kernel, uptime, informações de hardware e ações de energia (Reiniciar / Desligar).
* **`logs`:** Visualizador de logs do `systemd` (`journalctl`) em tempo real com filtro por unidade/serviço e nível de severidade.

### Fase 3 — Plugins Administrativos Oficiais [CONCLUÍDA 100%]
* **`discos` [CONCLUÍDO]:** Listagem de discos e partições (`lsblk`), uso de espaço (`df`), montagem/desmontagem, formatação (`ext4`/`xfs`/`ntfs`/`vfat`) e persistência no `/etc/fstab`.
* **`rede` [CONCLUÍDO]:** Gerenciamento de interfaces físicas e virtuais, configuração IPv4 (DHCP / Estático), gateway, DNS, criação de VLAN (802.1Q) e Bridge via `nmcli`.
* **`firewall` [CONCLUÍDO]:** Detecção automática de `ufw` ou `firewalld`, status/política padrão, ativação/desativação e gerenciamento de regras de entrada/saída.
* **`usuarios` [CONCLUÍDO]:** CRUD completo de usuários humanos (`UID >= 1000`), grupos primários/secundários, privilégios `sudo`, troca de senha e bloqueio/desbloqueio.
* **`bancos` [CONCLUÍDO]:** Gerenciamento de MariaDB/MySQL, PostgreSQL e Redis: status/controle de serviços, criação e exclusão de bancos, usuários e permissões.
* **`webservers` [CONCLUÍDO]:** Gerenciamento de Nginx, Apache2, Lighttpd e OpenLiteSpeed: status, portas em escuta e controle (`start`/`stop`/`restart`).
* **`maquinas` [CONCLUÍDO]:** Descoberta de hosts na rede local via `arp-scan` por interface, resolução reversa, identificação de fabricante MAC e teste de latência (`ping`).
* **`shares` [CONCLUÍDO]:** Gerenciamento unificado de compartilhamentos Samba (`/etc/samba/smb.conf` + `smbpasswd`) e exportações NFS (`/etc/exports` + `exportfs`).

### Fase 4 — Revisão/Polimento e Empacotamento `.deb` [EM ANDAMENTO]
* **Revisão Funcional e Visual por Card:**
  * `webservers` [REVISADO]: Suporte completo ao Lighttpd, modal de configurações gerais (porta HTTP, upload máximo, arquivos índice, ocultar versão, autoindex), gerenciador de Virtual Hosts com validação nativa e modal de desinstalação com confirmação por senha `sudo`.
  * `bancos` [REVISADO]: Suporte completo ao Redis (status, portas, uso de memória, chaves e `FLUSHALL`), listagem compacta de motores com ícone de status à esquerda (`verde` ativo / `cinza` inativo), criação e edição de bancos com Charset/Collation, gerenciamento de usuários/origem e permissões (`ALL`, `WRITE` sem delete e `SELECT`), além de botões alinhados no rodapé.
  * `usuarios` [REVISADO]: Gerenciamento e criação/remoção de grupos Linux (modal dedicado), listagem de grupos associados no modal de edição do usuário com botão de desassociar (`🗑️`) e associação rápida, ícone de status do usuário à esquerda (`verde` ativo / `cinza` bloqueado), cadeado dinâmico (`verde` aberto / `laranja` fechado) e botões `Grupos` e `Usuário` alinhados no rodapé.
  * Pendentes de revisão: `firewall`, `shares`, `maquinas`, `rede`, `discos` e cards nativos (`cpu`, `memoria`, `sistema`, `logs`).
* **Empacotamento Oficial `.deb`:**
  * Criação de unidade `systemd` (`/etc/systemd/system/meu-painel.service`).
  * Scripts de ciclo de vida Debian (`postinst`, `prerm`, `postrm`) e manifesto `nfpm.yaml` para geração do pacote `meu-painel_1.0.0_amd64.deb`.
