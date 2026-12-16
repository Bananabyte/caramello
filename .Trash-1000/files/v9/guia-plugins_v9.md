# Guia Técnico de Desenvolvimento de Plugins — Meu Painel

**Versão:** 1.0.0 / 1.1.0-dev (Compatível com Cofre AES-256-GCM e CSP Estrito)

---

## 1. Estrutura Obrigatória de um Plugin
Todo plugin deve ser compactado em `.zip` contendo uma pasta raiz com o mesmo `<id>` declarado no `manifest.json`:

```text
meu-plugin/
├── manifest.json          # Metadados, grupo, timeout e whitelist de scripts
├── meu-plugin.html        # Estrutura DOM do card (raiz <article class="card card-<id>">)
├── meu-plugin.css         # Estilos isolados sob .card-<id>
├── meu-plugin.js          # Módulo ES6 exportando iniciarCard(elementoCard, Painel)
├── docs/                  # (Opcional) Arquivos auxiliares de leitura (ex: base-conhecimento.md)
└── scripts/               # Scripts executáveis (.sh) autorizados no manifest.json
    └── listar.sh
```

---

## 2. Contrato do `manifest.json`

```json
{
  "id": "meu-plugin",
  "nome": "Nome Exibido no Card",
  "versao": "1.0.0",
  "autor": "Seu Nome",
  "descricao": "Resumo curto da funcionalidade.",
  "icone": "fa-solid fa-server",
  "grupo": "infra",
  "ativo_padrao": true,
  "ordem_padrao": 50,
  "timeout_segundos": 30,
  "scripts": [
    "listar.sh",
    "aplicar.sh"
  ]
}
```
* `id`: Apenas letras minúsculas, números e hífen (`^[a-z0-9][a-z0-9\-]{1,30}$`).
* `grupo`: `"metricas"` (linha superior) ou `"infra"` (linha inferior).
* `timeout_segundos`: Opcional (padrão `30`, máximo `300`). Recomendado aumentar (ex: `120`) apenas para plugins que executam tarefas pesadas como inferência local de IA em CPU.
* `scripts`: **Whitelist obrigatória.** Qualquer script não listado aqui será bloqueado pelo backend Go.

---

## 3. Padrão Visual (HTML & CSS)
1. **Elemento Raiz:** O arquivo `<id>.html` deve ter exatamente um elemento raiz `<article class="card card-<id>">`.
2. **Cabeçalho Limpo:** Contém apenas o ícone, título (`<header class="card-header">`) e o botão de atualização (`🔄`).
3. **Rodapé Padronizado:** Controles de filtro, status e botões de ação ficam alinhados na base do `.card-body`.
4. **Conformidade com CSP:** Não utilize atributos `style="..."` inline nem handlers `onclick="..."` no HTML. Modais devem ter regras isoladas no `<id>.css` (`.card-<id> .modal-overlay { position: fixed; inset: 0; ... }`).
5. **Preparação para `i18n` (v1.1.0):** Utilize atributos `data-i18n="meu-plugin.chave"` nos textos estáticos do HTML para suportar tradução automática mantendo o texto padrão como fallback.

---

## 4. API JavaScript Disponível (`Painel`)
O módulo `<id>.js` deve exportar `export async function iniciarCard(elementoCard, Painel)`:

* `await Painel.rodarScript(cardId, nomeScript, parametrosObj)`: Executa um script autorizado e retorna `{ ok, saida, erro, codigo_ret }`.
* `Painel.abrirTerminalComComando(comando)`: Abre o terminal administrativo interativo já preenchido com um comando de instalação longa (ex.: `apt install`).

---

## 5. Regras de Segurança para Scripts `.sh`
Como os scripts executam com privilégios de `root` e passam pela verificação criptográfica **AES-256-GCM + SHA-256**:

1. **Cabeçalho & `PATH`:** Sempre inicie com:
   ```bash
   #!/usr/bin/env bash
   set -euo pipefail
   export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
   ```
2. **Leitura de Parâmetros:** O backend Go injeta cada chave enviada pelo JS com o prefixo `PARAM_` em maiúsculas (ex.: `DOMINIO` vira `PARAM_DOMINIO`). Nunca passe variáveis diretamente dentro de strings `bash -c "..."` ou `python3 -c "..."`; leia sempre via `os.environ.get("PARAM_...", "")`.
3. **Permissões e Integridade:** Ao instalar um `.zip`, o painel define automaticamente `chown root:root` e `chmod 0750` nos scripts e registra seus hashes SHA-256 no cofre criptografado `/var/lib/meu-painel/integridade.enc`. Qualquer alteração manual posterior no arquivo bloqueia sua execução até ser reinstalado ou revalidado.
