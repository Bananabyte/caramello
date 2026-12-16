# Checkpoint de Código Limpo — Meu Painel v0.8.1

> **IMPORTANTE:** Leia este arquivo antes de continuar o projeto. Ele contém as regras invioláveis, os débitos técnicos conhecidos e o estado atual da arquitetura.

## 1. Regras Invioláveis

| Regra | O que significa |
|---|---|
| **Zero HTML no JS** | Nunca use `innerHTML = "<div>..."`. Use `<template>` no HTML e `cloneNode(true)` no JS. |
| **CSS separado** | Nunca use `style="..."` no JS. Use classes no `global.css` ou em arquivos específicos. |
| **Backend modular** | Cada pacote em `interno/` deve ser independente. O `main.go` só chama `ObterDados()` (ou handlers HTTP). |
| **Fallbacks para VM** | Não assuma que sensores de temperatura ou tipo de RAM existem. Use "N/A" ou "VRAM (Virtualizada)". |
| **Cache para comandos externos** | Para `systemctl`, `ufw`, etc., use cache em memória com TTL (ex: 30s) para não travar a UI. |
| **Execução como Root** | O painel deve ser executado como `root` (ou com regras de `sudoers`). Sem isso, os cards de infraestrutura ficam vazios. |
| **Cache Busting** | Se o navegador teimar em usar arquivos antigos, renomeie o arquivo principal (ex: `app.js` → `main.js`) e recompile. |
| **Verificar Console** | Se a tela ficar em branco, abra o Console (F12). Um simples 404 cancela a execução de todo o JS. |
| **Criar pastas no backend** | Ao adicionar um share NFS ou Samba, use `os.MkdirAll` e `os.Chmod 0777` no backend. |
| **Concatenar caminho no frontend** | O modal de shares deve concatenar o nome ao caminho base (`base + "/" + nome`) antes de enviar. |
| **NUNCA omitir código** | Ao enviar arquivos para o usuário, envie sempre o arquivo 100% completo, sem trechos ou "omiti por brevidade". |
| **Checar referências** | Se for alterar um JS ou HTML, certifique-se de que as classes/IDs do template batem com o que o JS espera. Se não tiver certeza, peça o arquivo ao usuário. |

## 2. Débitos Técnicos Conhecidos (Corrigir)

| Arquivo | Problema | Solução Sugerida |
|---|---|---|
| `interno/sistema/metricas.go` | Código duplicado e não chamado. | Deletar o arquivo. |
| `dist/html/cards/sistema.html` | Botão de edição sem função. | Remover ou implementar. |
| `interno/terminal/terminal.go` | Sem autenticação. | Implementar JWT na Fase 4. |
| `webservers` e `bancos` | Cards apenas leem dados, não têm ações. | Implementar modais de gerenciamento (start/stop/restart) na Fase 3. |
| `discos` | Card apenas lê dados, não tem ações. | Implementar montar/desmontar partições. |
| `rede` | O botão "Gerenciar" já checa o `nmcli`, mas a interface de VLAN/Bridge/IP ainda não foi construída. | Implementar o modal de gerenciamento de rede. |

## 3. Próximo Passo (Fase 3 — Finalização)

**Opção A (Ações de WebServers e Bancos):**
- Implementar os modais de gerenciamento para os botões "Gerenciar →" dos cards de Web Servers e Bancos (botões de `systemctl restart`, `stop`, `start`).

**Opção B (Ações de Discos):**
- Implementar o modal de gerenciamento de discos para montar/desmontar partições.

**Opção C (Gerenciamento de Rede):**
- Construir o modal do card de Rede para configurar IP (DHCP/Estático), criar VLANs e Bridges via `nmcli`.

## 4. Referências Rápidas

- **Estrutura do projeto:** Ver `estrutura.md`.
- **Escopo e roadmap:** Ver `escopo.md`.
- **Comando para recompilar:** `go build -o meu-painel .`
- **Comando para rodar:** `sudo ./meu-painel`

## 5. Backlog Futuro (Ideias Pós-Fase 4)
- **Política de PAM no Painel:** Adicionar interface para ler e alterar o número de tentativas falhas antes do bloqueio (ex: editar `faillock.conf` ou `common-auth` via painel).
- **Instalação Automática de Dependências:** Botão inteligente para instalar dependências ausentes (ex: `arp-scan`, `nmap`) via terminal web.
- **Estilização de Mensagens no Terminal:** Criar classes CSS específicas (ex: `.terminal-sucesso`, `.terminal-erro`) para colorir a mensagem de "Comando finalizado" no terminal web.