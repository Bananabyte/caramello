# Meu Painel — Escopo e Status do Projeto (v0.8.1)

> **Status:** Fase 3 (Ações de Gerenciamento) — Firewall, Compartilhamentos (Samba/NFS), Identidades (Usuários/Grupos) e Integração de Permissões concluídos. Próximo: Ações de WebServers/Bancos ou Discos.
> **Premissa Absoluta:** Código Limpo e Modularidade Extrema. Nenhum HTML ou CSS deve ser gerado dentro do JavaScript.
> **Requisito de Execução:** O binário **deve** ser executado como `root` (ou com regras de sudoers específicas) para que os cards de infraestrutura funcionem.

---

## 1. Visão geral

**Meu Painel** é uma alternativa leve e modular ao Cockpit do Linux. Foco em não intrusividade: binário único em Go, frontend embutido, removível por `rm`. Gerenciamento por plugins independentes.

### Objetivos principais
- **Leveza máxima**: binário único em Go, sem dependências de runtime.
- **Não intrusividade**: instalar = copiar binário; desinstalar = `rm`.
- **Modularidade real**: frontend em componentes (HTML/CSS/JS separados) e backend em pacotes Go.
- **Código Limpo**: injeção zero de HTML no JS. Uso de `<template>`.
- **Transparência**: estado real do servidor sem terminal.
- **Visual moderno**: tema escuro OpenLiteSpeed, menu lateral retrátil, scrollbar customizada, cards equilibrados e logs colapsáveis.

---

## 2. Stack Tecnológica

| Camada | Escolha | Status |
|---|---|---|
| **Backend** | Go (Golang) | ✅ Implementado |
| **Frontend** | HTML5 + CSS3 + JS Puro (ES Modules) | ✅ Implementado |
| **Ícones** | FontAwesome Free (local, embutido) | ✅ Implementado |
| **Comunicação** | HTTP REST + JSON | ✅ Implementado |
| **Logs em Tempo Real** | Server-Sent Events (SSE) | ✅ Implementado |
| **Terminal Web** | Modal + streaming via `fetch` (com aviso de fim de execução) | ✅ Implementado |
| **Gerenciamento de Firewall** | Ações via UFW/Firewalld | ✅ Implementado |
| **Gerenciamento de Samba** | CRUD de shares, usuários, workgroup, serviços e permissões | ✅ Implementado |
| **Gerenciamento de NFS** | CRUD de exports e serviços | ✅ Implementado |
| **Gerenciamento de Identidades** | CRUD de usuários, grupos, políticas de senha e bloqueios | ✅ Implementado |
| **Varredura de Rede** | Leitura ARP + `arp-scan` com auto-scan de 60s | ✅ Implementado |
| **HTTPS** | Certificado autoassinado na 1ª execução | 🔓 Pendente |
| **Autenticação** | Senha única (hash bcrypt) + usuários Linux | 🔓 Pendente |

---

## 3. Estado Atual (O que já funciona ✅)

- **Servidor Go**: roda na porta 8080 e serve o frontend embutido.
- **Interface Modular**: HTML/CSS/JS divididos em componentes. Zero HTML dentro do JS.
- **Menu Lateral Retrátil**: Oculta legendas, expande ao passar o mouse.
- **Cards de Hardware**: CPU, Memória, Sistema, Discos, Rede.
- **Card de Máquinas na Rede**: Detecção ativa e contínua (auto-scan de 60s), ícones de dispositivo (Smartphone, Gateway, VM, etc.) e status Online/Offline persistente.
- **Logs SSE**: Streaming em tempo real, filtro, pausa e botão que **colapsa o card** quando oculto.
- **Terminal Web**: streaming via `fetch` com controle de `cwd`, histórico e **aviso visual de fim de execução**.
- **Card de Compartilhamentos**:
  - Identifica Samba e NFS.
  - **Samba**: CRUD de shares, navegação de pastas, gerenciamento de usuários Samba (pdbedit), alteração de Workgroup, Start/Stop do serviço e **seleção de Usuários/Grupos permitidos por share**.
  - **NFS**: CRUD de exports (Path, Host, Opções) e Start/Stop do serviço.
- **Card de Identidades (Grupos e Usuários)**:
  - Listagem de usuários e grupos do sistema.
  - Modal de Criação de Usuário (com verificação de senha e checkboxes de grupos, incluindo **sudo**).
  - Modal de Criação de Grupo (Comum ou Sistema).
  - Hub Central de Visualização.
  - Gerenciamento de Membros (Checkboxes para adicionar/remover em lote).
  - Alteração de Senha com opções de **forçar troca no próximo login**, **expiração por dias** e **inativação pós-expiração**.
  - **Bloqueio/Desbloqueio** de contas (ícone de cadeado dinâmico).
  - **Reset de tentativas falhas** (via `faillock` / `pam_tally2`).
- **Card de Firewall**: Detecta `ufw` e `firewalld`, lê portas e regras com cache TTL de 30s. Modal de gerenciamento completo.

---

## 4. Roadmap de Implementação

- [x] **Fase 1: Esqueleto e Prova de Conceito**
- [x] **Fase 2: Dashboard (Métricas e Infraestrutura)**
- [x] **Fase 3: Ações de Gerenciamento (Backend e Modais) — Parcial**
    - [x] Plugin Firewall (Adicionar/Remover/Editar regras).
    - [x] Plugin Compartilhamentos (CRUD Samba, Workgroup, Serviço, Permissões, CRUD NFS).
    - [x] Plugin Identidades (CRUD Usuários e Grupos + Sudo + Políticas de Senha e Bloqueio).
    - [x] Plugin Máquinas na Rede (Scan ativo com `arp-scan`, Auto-scan e status).
    - [ ] Plugin Web Servers / Bancos (Ações de start/stop/restart).
    - [ ] Plugin Discos (Ações de montar/desmontar).
- [ ] **Fase 4: Segurança e Empacotamento**
    - [ ] Autenticação (bcrypt), HTTPS e `.deb` com `nfpm` (incluindo dependências como `arp-scan`).

---

## 5. Débitos Técnicos Mapeados (A corrigir)

1. **`interno/sistema/metricas.go`**: Arquivo legado. **Recomendação: excluir.**
2. **Autenticação**: Rotas de API e terminal sem autenticação. **Recomendação: Fase 4.**
3. **Botão de edição no Sistema**: O `sistema.html` tem um botão de edição (lápis) sem função.
4. **Ações de WebServers/Bancos**: Cards apenas leem os dados, modais de gestão pendentes.
5. **Ações de Discos**: Card apenas lê os dados, modal de montar/desmontar pendente.
6. **Tratamento de rede**: A rota `/api/rede/gerenciar` já valida a presença do `nmcli`, mas a interface do modal de gerenciamento de rede (VLAN/Bridge/IP) ainda precisa ser construída.

---

## 6. Backlog para Versões Futuras

1. **Configuração de PAM via Painel:** Adicionar interface para ler e modificar o número máximo de tentativas falhas antes do bloqueio (lendo/gravando em `/etc/security/faillock.conf` ou `/etc/pam.d/common-auth`).
2. **Instalação Automática de Dependências:** Implementar um sistema inteligente de detecção onde, se o painel identificar que uma dependência (ex: `arp-scan`, `smbclient`, `nfs-common`, `nmap`) não está instalada, ele ofereça um botão "Instalar" que abre o terminal web com o comando `apt install` pré-preenchido.
3. **Estilização de Mensagens no Terminal:** Criar classes CSS específicas (ex: `.terminal-sucesso`, `.terminal-erro`) para colorir a mensagem de "Comando finalizado" no terminal web, deixando o visual mais agradável e intuitivo.