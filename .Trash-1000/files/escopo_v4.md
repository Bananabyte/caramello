# Meu Painel — Escopo e Status do Projeto (v0.4.0)

> **Status:** Fase 3 (Ações de Gerenciamento) — Firewall e Compartilhamentos concluídos. Próximo: Usuários e WebServers.
> **Premissa Absoluta:** Código Limpo e Modularidade Extrema. Nenhum HTML ou CSS deve ser gerado dentro do JavaScript.
> **Requisito de Execução:** O binário **deve** ser executado como `root` (ou com regras de sudoers específicas) para que os cards de infraestrutura (Serviços, Firewall, Shares) funcionem.

---

## 1. Visão geral

**Meu Painel** é uma alternativa leve e modular ao Cockpit do Linux. Foco em não intrusividade: binário único em Go, frontend embutido, removível por `rm`. Gerenciamento por plugins independentes.

### Objetivos principais
- **Leveza máxima**: binário único em Go, sem dependências de runtime.
- **Não intrusividade**: instalar = copiar binário; desinstalar = `rm`.
- **Modularidade real**: frontend em componentes (HTML/CSS/JS separados) e backend em pacotes Go.
- **Código Limpo**: injeção zero de HTML no JS. Uso de `<template>`.
- **Transparência**: estado real do servidor sem terminal.
- **Visual moderno**: tema escuro OpenLiteSpeed.

---

## 2. Filosofia e Restrições (Fechadas 🔒)

| Restrição | Consequência prática |
|---|---|
| **Um único binário** | Frontend embutido via `embed` do Go. |
| **Sem dependências de runtime** | Nada de Node.js, Python, PHP. |
| **Removível por exclusão** | Nenhum arquivo fora da pasta do binário (exceto logs/config). |
| **Sem daemons extras** | O usuário decide se cria unit no systemd. |
| **Leitura de /proc e /sys** | Preferir arquivos do kernel a comandos externos. |
| **Dependências opcionais** | `smbstatus`, `lm-sensors` etc. ocultam a funcionalidade se ausentes. |
| **Início é somente leitura** | Ações destrutivas só nos plugins, com confirmação dupla. |
| **Paleta OpenLiteSpeed** | Fundo `#0b111a`, cards `#15202e`, destaque verde `#1abc9c`. |
| **Código Limpo (Imperativo)** | Separação total: HTML no HTML, CSS no CSS, JS focado em preencher e clonar `<template>`. |
| **Execução como Root** | Necessário para ler status de serviços e firewall. Mitigado na Fase 4 com autenticação forte. |

---

## 3. Stack Tecnológica

| Camada | Escolha | Status |
|---|---|---|
| **Backend** | Go (Golang) | ✅ Implementado |
| **Frontend** | HTML5 + CSS3 + JS Puro (ES Modules) | ✅ Implementado |
| **Ícones** | FontAwesome Free (local, embutido) | ✅ Implementado |
| **Comunicação** | HTTP REST + JSON | ✅ Implementado |
| **Logs em Tempo Real** | Server-Sent Events (SSE) | ✅ Implementado (Linha 4) |
| **Terminal Web** | Modal + streaming via `fetch` | ✅ Implementado (sem auth — débito) |
| **Gerenciamento de Firewall** | Ações via UFW/Firewalld | ✅ Implementado |
| **Gerenciamento de Samba** | CRUD de shares, usuários e grupos | ✅ Implementado |
| **HTTPS** | Certificado autoassinado na 1ª execução | 🔓 Pendente |
| **Autenticação** | Senha única (hash bcrypt) + usuários Linux | 🔓 Pendente (Fase 4) |

---

## 4. Mapa da Aplicação (Telas)

### 4.1 Tela: Início (Dashboard)

| Linha | Seção | Status |
|---|---|---|
| 1 (Topo) | **Logs do Sistema** (SSE, filtro e pausa) | ✅ Concluído |
| 1 | **CPU**, **Memória**, **Sistema** | ✅ Concluído |
| 2 | **Discos**, **Compartilhamentos**, **Rede** | ✅ Concluído (Leitura + Ações Samba) |
| 3 | **Máquinas na Rede**, **Bancos de Dados**, **Web Servers** | ✅ Concluído (Leitura + Botões de Instalação) |
| 3 | **Firewall** | ✅ Concluído (Leitura + Ações UFW/Firewalld) |

### 4.2 Telas dos Plugins (Gerenciamento completo)
- **Discos:** Montar, desmontar, formatar. (Card existe, ações pendentes)
- **Rede:** Configurar IP, interfaces, VPNs. (Card existe, ações pendentes)
- **Web Servers:** Vhosts, permissões, restart/stop. (Card existe, ações pendentes)
- **Bancos:** Criar DB, backup, usuários. (Card existe, ações pendentes)
- **Compartilhamentos:** Adicionar/remover/editar shares, criar/remover usuários Samba. (✅ Implementado)
- **Firewall:** Adicionar/remover/editar regras (entrada/saída, IP/rede/app). (✅ Implementado)

---

## 5. Estado Atual (O que já funciona ✅)

- **Servidor Go**: roda na porta 8080 e serve o frontend embutido.
- **Interface Modular**: HTML/CSS/JS divididos em componentes. Zero HTML dentro do JS.
- **Ícones**: FontAwesome carregando offline.
- **Logs SSE**: Streaming em tempo real com filtro, botão Pausar/Retomar e Mostrar/Ocultar.
- **Terminal Web**: streaming via `fetch` com controle de `cwd` e histórico de comandos (⬆/⬇).
- **Card de CPU**: Uso real, top 5 processos, modelo e clock.
- **Card de Memória**: Uso real, top 5 processos, fallback de VRAM.
- **Card de Sistema**: Hostname, IP, SO, Hora, Temperatura, BIOS.
- **Card de Discos**: Uso (%), R/W (MB/s) calculados por amostragem delta.
- **Card de Compartilhamentos**: Identifica Samba e NFS, lê `smb.conf` e `/etc/exports`. Modal de gerenciamento com:
  - Listagem de shares com descrição e permissão.
  - Adição automática de pasta (criação e permissão `777`).
  - Edição e remoção de shares.
  - Navegação de pastas para selecionar o caminho base.
  - Gerenciamento de usuários do Samba (criar/remover senhas).
- **Card de Rede**: Interfaces, IP, MAC, Throughput (↓↑) e Sinal Wi-Fi.
- **Card de Máquinas**: Lista ARP com resolução de DNS assíncrona, heurística de fabricante (MAC OUI) e tags (Gateway/VM/Host).
- **Card de Bancos de Dados**: Detecta MariaDB, MySQL, PostgreSQL, MongoDB, Redis. Botão de instalação integrado.
- **Card de Web Servers**: Detecta Nginx, Apache, Lighttpd, Caddy, etc. Botão de instalação integrado.
- **Card de Firewall**: Detecta `ufw` e `firewalld`, lê portas e regras com cache TTL de 30s. Modal de gerenciamento com:
  - Listagem de regras (entrada/saída, IP/rede/app).
  - Adição de regras (com origem e direção).
  - Edição e remoção de regras.
  - Classificação visual em "Abertas", "Rede Local", "Acesso Específico" e "Bloqueadas".

---

## 6. Decisões Fechadas (Configuração)

| Decisão | Escolha |
|---|---|
| **Porta** | Configurável via flag (`-porta 8080`) |
| **Configuração** | Flags essenciais + `config.json` opcional |
| **Logs** | Arquivo `painel.log` na pasta do binário (permissão 600) |
| **Permissões** | Execução como root (ou sudoers específico) |
| **HTTPS** | Certificado autoassinado gerado na 1ª execução |
| **Autenticação** | Senha única (hash bcrypt) no `config.json` |

---

## 7. Roadmap de Implementação

- [x] **Fase 1: Esqueleto e Prova de Conceito**
- [x] **Fase 2: Dashboard (Métricas e Infraestrutura)**
    - [x] Linha 1: CPU, Memória, Sistema.
    - [x] Linha 2: Discos, Shares, Rede.
    - [x] Linha 3: Máquinas, Bancos, WebServers, Firewall.
    - [x] Linha 4: Logs em Tempo Real (SSE).
- [x] **Fase 3: Ações de Gerenciamento (Backend e Modais) — Parcial**
    - [x] Plugin Firewall (Adicionar/Remover/Editar regras com Origem e Direção).
    - [x] Plugin Compartilhamentos (Adicionar/Remover/Editar shares, Gerenciar Usuários Samba).
    - [ ] Plugin Discos (Ações).
    - [ ] Plugin Rede (Ações).
    - [ ] Plugin Web Servers / Bancos (Ações).
- [ ] **Fase 4: Segurança e Empacotamento**
    - [ ] Autenticação (bcrypt), HTTPS e `.deb` com `nfpm`.

---

## 8. Débitos Técnicos Mapeados (A corrigir)

1. **`interno/sistema/metricas.go`**: Arquivo legado que duplica a lógica de `cpu.go` e `memoria.go`. Não é usado pelo `main.go`. **Recomendação: excluir o arquivo.**
2. **Autenticação**: O terminal web (`/api/terminal/exec`) e as rotas de API não têm autenticação. **Recomendação: implementar JWT/Sessão na Fase 4.**
3. **Typo no Sidebar**: O `sidebar.html` tem `<span>Iníc>io</span>`. Deve ser corrigido para "Início".
4. **Botão de edição no Sistema**: O `sistema.html` tem um botão de edição (lápis) que não possui funcionalidade implementada no JS.
5. **Backend retorna `null`**: O pacote `webservers` retorna `null` em vez de `[]` quando não encontra serviços. **Recomendação: inicializar slices com `[]Tipo{}` em vez de `var lista []Tipo`.**
6. **Samba `valid users`**: O `adicionarShare` força `valid users = @sambashare`. Usuários fora desse grupo não conseguem acessar. O ideal é permitir a configuração por share ou remover essa restrição.

---

## 9. Lições Aprendidas (Checkpoint de Código Limpo)

- **NUNCA** concatenar strings de HTML dentro do JavaScript (`innerHTML = "<div>..."`).
- **SEMPRE** usar a tag `<template>` no HTML e clonar via `cloneNode(true)` no JS.
- **SEMPRE** separar a lógica de backend em pacotes independentes.
- **SEMPRE** manter o CSS no `global.css` ou em arquivos de card específicos, nunca em estilos inline no JS.
- **NUNCA** assumir que uma VM tem acesso ao hardware real (sensores de temperatura, tipo de RAM).
- **SEMPRE** usar **cache em memória (TTL)** para status de serviços externos (`systemctl`, `ufw`) para não travar a UI a cada 1.5s.
- **SEMPRE** verificar o Console do navegador (F12) se a tela ficar em branco. Um simples erro 404 (ex: `log.js` em vez de `logs.js`) cancela a execução de todo o `app.js`.
- **SEMPRE** executar o painel como `root` para que os cards de infraestrutura consigam ler os status dos serviços.
- **NOVO:** Ao criar pastas de compartilhamento, usar `os.MkdirAll` e `os.Chmod` (0777 para testes) no backend para evitar erros de permissão no Samba.
- **NOVO:** O modal de compartilhamentos deve concatenar automaticamente o nome do share ao caminho base da pasta (ex: `/home/user` + `teste` = `/home/user/teste`).

---

*Documento vivo. Última atualização: 2026-12-11.*
*Próxima revisão: ao iniciar a Fase 4 (Autenticação) ou Fase 3 (Discos/Rede/WebServers).*