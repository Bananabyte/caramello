# Guia de Desenvolvimento de Plugins — Caramello

## 1. Estrutura Obrigatória de um Plugin (`.zip`)
Todo plugin distribuído em `.zip` deve conter na raiz (ou em uma única subpasta com o mesmo `id`) os seguintes arquivos:

```text
meu-plugin/
├── manifest.json           # Metadados, scripts autorizados e timeout opcional
├── meu-plugin.html         # Estrutura visual do card (usando <template> para listas)
├── meu-plugin.css          # Estilos isolados com prefixo próprio
├── meu-plugin.js           # Lógica ES Module exportando iniciarCard(container, api)
├── docs/                   # (Opcional) Manuais Markdown lidos pelo Assistente IA
└── scripts/
    └── acao.sh             # Scripts executáveis em Bash ou Python3
```

---

## 2. Contrato do `manifest.json`

```json
{
  "id": "meu-plugin",
  "nome": "Meu Plugin",
  "descricao": "Descrição breve exibida no catálogo",
  "icone": "fa-solid fa-cube",
  "grupo": "infra",
  "ativo_padrao": false,
  "ordem_padrao": 20,
  "timeout_segundos": 30,
  "scripts": ["listar.sh", "salvar.sh"],
  "dependencias": ["python3"]
}
```

* **`grupo`:** `"metricas"` (grade superior) ou `"infra"` (grade principal).
* **`timeout_segundos`:** Opcional (padrão `30`, máximo `300`). Útil para tarefas demoradas como backups ou inferência de IA local.
* **`scripts`:** Lista branca (*allowlist*) estrita. Nenhum script fora dessa lista pode ser executado.

---

## 3. Segurança e Cofre Criptográfico (`AES-256-GCM + SHA-256`)
1. Ao instalar um `.zip` pelo gerenciador de **Plugins**, o **Caramello** define automaticamente `chown root:root` e `chmod 0750` nos scripts e calcula seus hashes **SHA-256**, salvando-os no cofre criptografado `/var/lib/caramello/integridade.enc`.
2. Antes de cada execução, o backend valida o dono (`root`), as permissões e o hash SHA-256. Qualquer modificação não autorizada no disco bloqueia a execução imediatamente.
3. Todos os parâmetros enviados pelo frontend chegam ao script exclusivamente como variáveis de ambiente sanitizadas com prefixo **`PARAM_`** (ex: `PARAM_PORTA`). Nunca interpole variáveis shell dentro de `python3 -c "..."`; leia sempre via `os.environ.get("PARAM_...", "")`.

---

## 4. Regras de Frontend & Compatibilidade com Modo Foco
* **Zero estilos inline (`style="..."`) e zero HTML em strings (`innerHTML`):** O servidor aplica CSP estrito; utilize classes CSS e elementos `<template>`.
* **Modais internos:** Utilize `.modal-backdrop` para janelas modais abertas a partir do card — o **Caramello** garante automaticamente que elas abram em tela cheia (`z-index: 2000`) mesmo quando o card estiver expandido pelo **Modo Foco em Modal** da barra lateral.
