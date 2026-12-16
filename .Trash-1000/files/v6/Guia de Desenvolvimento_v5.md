# Meu Painel — Guia de Desenvolvimento de Plugins

## 1. Estrutura Obrigatória de um Plugin
Todo plugin externo reside em `plugins/cards/<id>/` (ou é distribuído como `<id>.zip` contendo a pasta `<id>/` na raiz):

```text
<id>/
├── manifest.json       # Metadados, grupo, dependências e whitelist de scripts
├── <id>.html           # Estrutura HTML do card, modais e <template>
├── <id>.css            # Estilos 100% escopados em .card-<id>
├── <id>.js             # Módulo ES6 exportando iniciarCard(elementoCard, Painel)
└── scripts/
    └── *.sh            # Scripts executáveis (chmod 0755) declarados no manifest.json
```

## 2. Contrato do `manifest.json`
```json
{
  "id": "exemplo",
  "nome": "Nome Exibido no Card",
  "descricao": "Descrição curta para o gerenciador de layout e plugins.",
  "icone": "fa-solid fa-cube",
  "grupo": "infra",
  "ativo_padrao": true,
  "ordem_padrao": 50,
  "scripts": ["listar.sh", "salvar.sh"],
  "dependencias": ["comando-cli"]
}
```
- `id`: Apenas letras minúsculas, números e hífen (`^[a-z0-9][a-z0-9\-]{1,30}$`).
- `grupo`: `"metricas"` (grid superior) ou `"infra"` (grid inferior).
- `scripts`: Whitelist obrigatória. Qualquer script fora dessa lista é bloqueado por `system/bridge.go`.

## 3. SDK Frontend (`window.Painel`)
Passado como segundo argumento para `export async function iniciarCard(elementoCard, Painel)`:

- `await Painel.rodarScript(cardID, nomeScript, { CHAVE: "valor" })`
  - Retorna `{ ok, saida, erro, codigo_ret }`.
  - Os parâmetros chegam ao script como variáveis de ambiente `PARAM_CHAVE`.
  - Nota RBAC: Usuários com perfil `leitor` recebem erro HTTP `403` ao tentar invocar scripts.
- `await Painel.lerArquivo("/caminho/permitido")`
  - Lê arquivos dentro da allowlist (`/proc/`, `/sys/`, `/etc/os-release`, `/var/log/`, etc.).
- `await Painel.verificarDependencias(["cmd1", "cmd2"])`
  - Retorna o mapa `{ cmd1: { instalado, pacote_debian, comando_install } }`.
- `Painel.abrirTerminalComComando("comando non-interactive")`
  - Abre o Terminal Web com o comando preenchido (disponível apenas para `admin`).

## 4. Regras de Ouro de UI e Segurança
1. **Zero HTML em Strings JS:** Nunca use `innerHTML` com tags HTML. Crie `<template>` no `<id>.html` e clone via `template.content.cloneNode(true)`.
2. **Escopo Estrito de CSS:** Todas as regras em `<id>.css` devem começar com `.card-<id>` para não vazar estilos para outros cards ou modais globais.
3. **Sem `style="..."` Inline:** O painel aplica `Content-Security-Policy: style-src 'self'`. Use classes CSS (como `.oculto`) em vez de manipular `element.style`.
4. **Empacotamento `.zip`:**
   ```bash
   cd ~/meu-painel/plugins/cards
   sudo chmod +x <id>/scripts/*.sh
   zip -r ~/meu-painel/<id>.zip <id>/
   ```
