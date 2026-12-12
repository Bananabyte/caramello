
---

### 📄 3. `checkpoint_codigo.md`

```markdown
# Checkpoint de Código Limpo — Meu Painel v0.3.0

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
| **Verificar Console** | Se a tela ficar em branco, abra o Console (F12). Um simples 404 (ex: `log.js` em vez de `logs.js`) cancela a execução de todo o JS. |

## 2. Débitos Técnicos Conhecidos (Corrigir)

| Arquivo | Problema | Solução Sugerida |
|---|---|---|
| `interno/sistema/metricas.go` | Código duplicado e não chamado. | Deletar o arquivo. |
| `dist/html/sidebar.html` | Typo: `<span>Iníc>io</span>` | Corrigir para "Início". |
| `dist/html/cards/sistema.html` | Botão de edição sem função. | Remover ou implementar. |
| `interno/terminal/terminal.go` | Sem autenticação. | Implementar JWT na Fase 4. |
| `interno/webservers/webservers.go` | Retorna `null` quando não há serviços. | Inicializar com `[]WebServerInfo{}` em vez de `var lista []WebServerInfo`. |

## 3. Próximo Passo (Fase 3 ou Fase 4)

**Opção A (Fase 3 — Ações de Gerenciamento):**
- Implementar os modais de gerenciamento para os botões "Gerenciar →".
- Ex: no card de Web Servers, abrir modal com botões de `systemctl restart`, `stop`, `start`.
- Ex: no card de Bancos, abrir modal para criar DB, fazer backup, etc.
- Ex: no card de Discos, abrir modal para montar/desmontar partições.

**Opção B (Fase 4 — Segurança e Empacotamento):**
- Implementar autenticação com senha (bcrypt) no `main.go`.
- Gerar certificado HTTPS autoassinado na 1ª execução.
- Empacotar com `nfpm` para `.deb`.

## 4. Referências Rápidas

- **Estrutura do projeto:** Ver `estrutura.md`.
- **Escopo e roadmap:** Ver `escopo.md`.
- **Comando para recompilar:** `go build -o meu-painel .`
- **Comando para rodar:** `sudo ./meu-painel`
- **Para forçar atualização no navegador:** `Ctrl + Shift + R`.