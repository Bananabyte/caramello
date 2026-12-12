# Checkpoint de Código Limpo — Meu Painel v1.0.0

> **IMPORTANTE:** Leia este arquivo antes de escrever qualquer linha de código. Ele define as regras invioláveis da nova arquitetura modular v1.0.

## 1. Regras Invioláveis

| Regra | O que significa |
|---|---|
| **Zero HTML no JS** | Nunca use `innerHTML = "<div>..."`. Use `<template>` no `.html` do card e `cloneNode(true)` no `.js`. |
| **Zero CSS global inchado** | `reset.css` contém apenas variáveis `:root`, reset, grids e estilo base de modais/botões. Todo estilo específico fica no `<card>.css` dentro da pasta do card. |
| **Zero `style="..."` no JS** | Alterações visuais via JS devem usar exclusivamente `classList.add/remove/toggle`. |
| **Auto-descoberta por Manifesto** | Todo card (nativo ou plugin `.zip`) deve conter um `manifest.json` válido para ser reconhecido automaticamente pela UI e pelo menu de personalização. |
| **Plugins sem Go** | Cards plugáveis via `.zip` usam apenas `manifest.json`, `.html`, `.css`, `.js` e scripts `.sh` acionados via Ponte de Sistema (`Painel.rodarScript`). |
| **Segurança por Padrão** | Toda nova rota de mutação exige sessão válida + `X-CSRF-Token`. Todo parâmetro passado a scripts `.sh` deve ser validado via Regex no Go e injetado via variáveis de ambiente (`PARAM_*`). |
| **Fallbacks para VM** | Nunca assuma que sensores de temperatura ou tipos físicos de hardware existem. Use `"N/A"` ou `"Virtualizado"`. |
| **Cache para comandos externos** | Leituras recorrentes (`systemctl`, `ufw`, `lsblk`) devem usar `system/cache.go` com TTL (ex: 30s). |
| **NUNCA omitir código** | Ao gerar ou editar arquivos, entregue sempre o arquivo 100% completo, sem trechos omitidos. |
| **Backup contínuo no Git** | Ao finalizar cada componente ou card funcional, execute `git add .`, `git commit` e `git push`. |

## 2. Contrato Padrão de um Card (`manifest.json`)

Todo diretório dentro de `home/cards/<id>/` ou `plugins/cards/<id>/` deve seguir este formato:

```json
{
  "id": "exemplo",
  "nome": "Nome Exibido no Painel",
  "descricao": "Breve descrição exibida na tela de personalização",
  "icone": "fa-solid fa-server",
  "grupo": "infra",
  "ativo_padrao": true,
  "ordem_padrao": 10,
  "scripts": ["listar.sh", "executar.sh"]
}
```
*Nota: Apenas os scripts listados no array `"scripts"` do manifesto têm permissão para serem executados pela Ponte de Sistema.*

## 3. Referências Rápidas
- **Compilar binário:** `go build -o meu-painel .`
- **Executar em desenvolvimento:** `sudo ./meu-painel`
- **Arquivos ignorados no Git (`.gitignore`):** `config.json`, `*.pem`, `meu-painel`, `plugins/cards/*` (plugins instalados em runtime).
