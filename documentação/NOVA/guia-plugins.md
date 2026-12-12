# Guia Técnico de Desenvolvimento de Plugins — Meu Painel v1.0.0

> **Objetivo:** Este documento contém 100% das especificações, contratos de API, regras de segurança, classes CSS globais e esqueletos padrão necessários para desenvolver qualquer plugin (`.zip` ou em `plugins/cards/<id>/`) em uma sessão nova, **sem precisar carregar os arquivos do núcleo Go ou da UI base**.

---

## 1. Estrutura Obrigatória de um Plugin

Um plugin não possui código Go (`.go`, `.so` e `.exe` são bloqueados pelo instalador). Ele é composto exclusivamente por arquivos estáticos de frontend e scripts de sistema (`.sh` ou `.py`).

### Layout de Diretórios (para compactar no `.zip` ou salvar em `plugins/cards/<id>/`)

```text
<id>/
├── manifest.json       # [OBRIGATÓRIO] Metadados, grupo, scripts autorizados e dependências
├── <id>.html           # [OBRIGATÓRIO] Estrutura do card (<article class="card">), modais e <template>
├── <id>.css            # [OBRIGATÓRIO] Estilos 100% escopados em .card-<id>
├── <id>.js             # [OBRIGATÓRIO] Módulo ES que exporta iniciarCard(elementoCard, Painel)
└── scripts/            # [OPCIONAL] Scripts executáveis (.sh ou .py) autorizados no manifest.json
    ├── listar.sh       # Convenção: prefixo "listar" ou "status" NÃO gera entrada no audit.log
    └── executar.sh     # Convenção: demais prefixos SÃO registrados no audit.log
```

**Regras do Pacote `.zip` (validadas por `system/plugins.go`):**
- O `manifest.json` pode estar na raiz do `.zip` ou dentro de uma única subpasta `<id>/manifest.json`.
- Limite máximo do pacote `.zip`: **20 MB** (e **10 MB** por arquivo interno).
- Arquivos proibidos: `.go`, `.so`, `.exe` e caminhos com `..` (*Zip Slip* bloqueado).
- Arquivos dentro de `scripts/` ou com extensão `.sh` recebem permissão `0755` automaticamente na instalação.
- O `<id>` deve respeitar estritamente a Regex: `^[a-z0-9][a-z0-9\-]{1,30}$`.

---

## 2. Contrato do `manifest.json`

```json
{
  "id": "exemplo",
  "nome": "Título Exibido no Card",
  "descricao": "Descrição curta exibida no modal de personalização.",
  "icone": "fa-solid fa-hard-drive",
  "grupo": "infra",
  "ativo_padrao": true,
  "ordem_padrao": 50,
  "scripts": [
    "listar.sh",
    "aplicar.sh"
  ],
  "dependencias": [
    "lsblk",
    "smartctl"
  ]
}
```

### Campos do Manifesto:
- `id`: identificador único em minúsculas/hífen (deve coincidir com o nome dos arquivos `<id>.html`, `<id>.css`, `<id>.js`).
- `grupo`: `"metricas"` (renderizado no grid superior `#grid-metricas`, min-width `290px`) ou `"infra"` (renderizado no grid inferior `#grid-infra`, min-width `380px`).
- `scripts`: **Whitelist obrigatória**. O backend rejeita qualquer chamada a um script em `scripts/` que não esteja listado exatamente neste array.
- `dependencias`: lista de binários do sistema operacional verificados via `Painel.verificarDependencias(...)`.

---

## 3. SDK Global `Painel` (Injetado em `iniciarCard(elementoCard, Painel)`)

O maestro `system/ui/app.js` carrega `<id>.css`, injeta `<id>.html` no grid e importa `<id>.js` chamando `export async function iniciarCard(elementoCard, Painel)`.

### Métodos Disponíveis no Objeto `Painel`:

1. **`await Painel.rodarScript(cardID, nomeScript, parametros = {})`**
   - Envia `POST /api/bridge/script` com CSRF automático.
   - **Retorno JSON:**
     ```json
     {
       "ok": true,
       "saida": "texto do stdout",
       "erro": "texto do stderr se houver",
       "codigo_ret": 0
     }
     ```
   - **Como os parâmetros chegam no `.sh`:** Cada chave de `parametros` vira uma variável de ambiente `PARAM_<CHAVE_MAIUSCULA>`.
     - Exemplo: `{ dispositivo: "/dev/sdb1", tipo_fs: "ext4" }` -> no Bash, leia `"$PARAM_DISPOSITIVO"` e `"$PARAM_TIPO_FS"`.
   - **Restrições de Segurança da Ponte (`system/bridge.go`):**
     - Nomes das chaves devem respeitar `^[A-Z0-9_]{1,32}$`.
     - Valores são bloqueados se contiverem `` ` ``, `$`, `;`, `|`, `&`, `>`, `<`, `\n`, `\r` ou byte nulo `\0`.
     - Valores são bloqueados se forem caminhos críticos do sistema: `/`, `/boot`, `/etc`, `/var`, `/usr`, `/bin`, `/sbin`, `/lib`, `/lib64`, `/root`.
     - Timeout máximo de execução por script: **30 segundos**.
     - Chaves contendo `SENHA`, `PASS` ou `TOKEN` têm seus valores mascarados (`***`) no log de auditoria.

2. **`await Painel.verificarDependencias(["binario1", "binario2"])`**
   - Consulta `GET /api/dependencias?comandos=binario1,binario2` (com cache de 60s no backend).
   - **Retorno JSON:**
     ```json
     {
       "ok": true,
       "dependencias": {
         "ufw": {
           "comando": "ufw",
           "pacote_debian": "ufw",
           "instalado": false,
           "caminho": "",
           "comando_install": "apt update && apt install -y ufw"
         }
       }
     }
     ```

3. **`await Painel.lerArquivo("/caminho/permitido")`**
   - Lê arquivos apenas dentro da allowlist: `/proc/`, `/sys/`, `/etc/samba/`, `/etc/exports`, `/etc/fstab`, `/etc/os-release`, `/etc/hostname`, `/etc/resolv.conf`, `/var/log/` (máx. 1 MB).
   - **Retorno JSON:** `{ "ok": true, "conteudo": "..." }`.

4. **`Painel.abrirTerminalComComando("apt update && apt install -y pacote")`**
   - Abre o modal do Terminal Web já preenchido com o comando sugerido para o administrador executar.

5. **`await Painel.fetchAPI(url, opcoes)`**
   - Wrapper de `fetch` que injeta `X-CSRF-Token` automaticamente e redireciona para `/login` em caso de `401`.

---

## 4. Classes Globais & Variáveis CSS Disponíveis (`reset.css`)

Não recrie estilos que já existem no `reset.css`. Utilize as classes padrão abaixo dentro do `<id>.html` e use apenas as variáveis `--*` no `<id>.css`:

### Variáveis `:root`
- Fundos: `--bg-body` (`#0f1117`), `--bg-card` (`#161922`), `--bg-card-header` (`#1c202b`), `--bg-input` (`#0d0f14`), `--bg-hover` (`#232836`), `--bg-modal` (`#181c26`)
- Bordas: `--border-color` (`#272c3a`), `--border-focus` (`#3b82f6`)
- Textos: `--text-primary` (`#f1f5f9`), `--text-secondary` (`#94a3b8`), `--text-muted` (`#64748b`)
- Semânticas: `--accent` (`#3b82f6`), `--accent-hover` (`#2563eb`), `--success` (`#10b981`), `--warning` (`#f59e0b`), `--danger` (`#ef4444`)
- Raios e Fontes: `--radius-sm` (`6px`), `--radius-md` (`10px`), `--radius-lg` (`14px`), `--font-sans`, `--font-mono`

### Classes Prontas do `reset.css`
- **Estrutura de Card:** `.card`, `.card-header`, `.card-title`, `.card-body`
- **Botões:** `.btn`, `.btn-primary`, `.btn-danger`, `.btn-sm`
- **Badges:** `.badge`, `.badge-success`, `.badge-warning`, `.badge-danger`, `.badge-muted`
- **Formulários:** `.form-group`, `.form-label`, `.form-input`, `.form-select`
- **Modais:** `.modal-backdrop`, `.modal-box`, `.modal-lg`, `.modal-header`, `.modal-title`, `.modal-body`, `.modal-footer`
- **Utilitários:** `.oculto` (`display: none !important`), `.texto-erro`, `.texto-sucesso`, `.texto-muted`

---

## 5. Regras Invioláveis de Código Limpo para Plugins

1. **Zero HTML em Strings JS:** Nunca use `innerHTML = "..."`. Defina `<template class="tpl-...">` dentro do `<id>.html` e use `tpl.content.cloneNode(true)` + `textContent`.
2. **Zero `style="..."` no JS:** Nunca altere `elemento.style.*`. Use `classList.add/remove/toggle` ou elementos nativos como `<progress value="..." max="100">`.
3. **Escopo Estrito de Seletores:**
   - No `<id>.css`, prefixe **100%** das regras com `.card-<id> ` (ex: `.card-discos .tabela-discos { ... }`) para nunca colidir com outros cards.
   - No `<id>.js`, busque elementos sempre a partir de `elementoCard.querySelector(...)` (nunca `document.getElementById(...)`).
4. **Tabelas Estáveis (Sem Pulo):** Toda tabela dinâmica deve usar `table-layout: fixed` com larguras definidas em `%` no `<colgroup>` ou `<th>` e `white-space: nowrap; overflow: hidden; text-overflow: ellipsis;` nas células de texto.
5. **Banner de Dependência Ausente:** Se `Painel.verificarDependencias` detectar que uma ferramenta (ex: `ufw`, `arp-scan`, `nmcli`) não está instalada, exiba um aviso amigável dentro do card com o pacote Debian correspondente e um botão que chama `Painel.abrirTerminalComComando(dep.comando_install)`.
6. **Saída JSON Limpa nos Scripts `.sh`:** Os scripts de listagem (`listar.sh`) devem imprimir JSON válido no `stdout` (preferencialmente usando `jq`, `python3 -c` ou ferramentas com `--json` como `lsblk -J`) para evitar erros de escape no JavaScript.

---

## 6. Esqueleto Padrão (Boilerplate) de um Plugin

### A. `<id>.html`
```html
<article class="card card-exemplo">
  <header class="card-header">
    <div class="card-title">
      <i class="fa-solid fa-cube"></i>
      <span>Nome do Módulo</span>
    </div>
    <button type="button" class="btn btn-sm ex-btn-atualizar" title="Atualizar">
      <i class="fa-solid fa-rotate"></i>
    </button>
  </header>

  <div class="card-body">
    <!-- Banner exibido apenas se faltar dependência no SO -->
    <div class="ex-banner-dep oculto">
      <p class="texto-erro ex-msg-dep"></p>
      <button type="button" class="btn btn-sm btn-primary ex-btn-instalar-dep">
        <i class="fa-solid fa-terminal"></i> Instalar Dependência
      </button>
    </div>

    <div class="ex-conteudo">
      <table class="ex-tabela">
        <thead>
          <tr>
            <th class="col-nome">Item</th>
            <th class="col-status">Status</th>
            <th class="col-acoes">Ações</th>
          </tr>
        </thead>
        <tbody class="ex-lista"></tbody>
      </table>
      <p class="ex-vazio texto-muted oculto">Nenhum registro encontrado.</p>
    </div>
  </div>

  <template class="tpl-ex-linha">
    <tr>
      <td class="item-nome"></td>
      <td><span class="badge item-status"></span></td>
      <td class="col-acoes">
        <button type="button" class="btn btn-sm item-btn-acao">Ação</button>
      </td>
    </tr>
  </template>
</article>
```

### B. `<id>.js`
```javascript
export async function iniciarCard(elementoCard, Painel) {
  const CARD_ID = "exemplo";
  const bannerDep = elementoCard.querySelector(".ex-banner-dep");
  const msgDep = elementoCard.querySelector(".ex-msg-dep");
  const btnInstalarDep = elementoCard.querySelector(".ex-btn-instalar-dep");
  const conteudo = elementoCard.querySelector(".ex-conteudo");
  const tbody = elementoCard.querySelector(".ex-lista");
  const msgVazio = elementoCard.querySelector(".ex-vazio");
  const tplLinha = elementoCard.querySelector(".tpl-ex-linha");
  const btnAtualizar = elementoCard.querySelector(".ex-btn-atualizar");

  let comandoInstalacao = "";

  async function checarRequisitos() {
    const resp = await Painel.verificarDependencias(["lsblk"]);
    const dep = resp?.dependencias?.lsblk;
    if (dep && !dep.instalado) {
      comandoInstalacao = dep.comando_install;
      msgDep.textContent = `Ferramenta '${dep.comando}' não instalada (pacote: ${dep.pacote_debian}).`;
      bannerDep.classList.remove("oculto");
      conteudo.classList.add("oculto");
      return false;
    }
    bannerDep.classList.add("oculto");
    conteudo.classList.remove("oculto");
    return true;
  }

  async function carregarDados() {
    const ok = await checarRequisitos();
    if (!ok) return;

    const res = await Painel.rodarScript(CARD_ID, "listar.sh");
    if (!res.ok) return;

    let itens = [];
    try {
      itens = JSON.parse(res.saida || "[]");
    } catch (_) {
      itens = [];
    }

    tbody.replaceChildren();
    if (itens.length === 0) {
      msgVazio.classList.remove("oculto");
      return;
    }
    msgVazio.classList.add("oculto");

    for (const item of itens) {
      const clone = tplLinha.content.cloneNode(true);
      clone.querySelector(".item-nome").textContent = item.nome;
      const badge = clone.querySelector(".item-status");
      badge.textContent = item.ativo ? "Ativo" : "Inativo";
      badge.classList.add(item.ativo ? "badge-success" : "badge-muted");
      tbody.appendChild(clone);
    }
  }

  btnInstalarDep.addEventListener("click", () => {
    if (comandoInstalacao) Painel.abrirTerminalComComando(comandoInstalacao);
  });

  btnAtualizar.addEventListener("click", carregarDados);

  await carregarDados();
}
```

### C. `scripts/listar.sh`
```bash
#!/usr/bin/env bash
set -euo pipefail

# Exemplo gerando JSON seguro sem depender de bibliotecas externas (usando python3 nativo do Debian)
python3 - << 'PY'
import json
dados = [
    {"nome": "item-1", "ativo": True},
    {"nome": "item-2", "ativo": False}
]
print(json.dumps(dados))
PY
```

---

## 7. Checklist Rápido de Entrega de um Novo Plugin

Ao solicitar a criação de qualquer plugin da Fase 3 (`discos`, `bancos`, `webservers`, `rede`, `maquinas`, `firewall`, `shares`, `usuarios`), basta anexar este `guia-plugins.md` na nova sessão e pedir:
> *"Com base no `guia-plugins.md`, gere todos os arquivos do plugin `<id>` para download."*

A resposta entregará:
1. `manifest.json`
2. `<id>.html`
3. `<id>.css`
4. `<id>.js`
5. Todos os scripts necessários em `scripts/*.sh`
6. Comando pronto para compactar em `<id>.zip` (`zip -r <id>.zip <id>/`) e instalar direto pelo botão **Plugins** do Meu Painel.
