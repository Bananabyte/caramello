# Guia de Desenvolvimento e Segurança de Plugins

## 1. Estrutura Obrigatória do Pacote `.zip`
```text
meu-plugin/
├── manifest.json       # Metadados e whitelist explícita de scripts
├── meu-plugin.html     # Raiz única <article class="card card-meu-plugin">
├── meu-plugin.css      # Estilos com escopo .card-meu-plugin
├── meu-plugin.js       # Módulo ES6 exportando iniciarCard(elementoCard, Painel)
└── scripts/            # Scripts executáveis (.sh) declarados no manifest.json
    └── listar.sh
```

## 2. Regras de Contrato Frontend (HTML / CSS / JS)
* **Raiz Única:** O arquivo `.html` deve começar com `<article class="card card-<id>">` e terminar com `</article>`.
* **Content Security Policy (CSP):** Nunca utilize atributos `style="..."` inline no HTML ou via `element.style` no JS; utilize classes CSS isoladas sob `.card-<id>`.
* **Modais Isolados:** Modais internos devem usar `.card-<id> .modal-overlay { position: fixed; inset: 0; z-index: 9999; ... }` para centralizar sobre a viewport.
* **Comunicação com Backend:** Use sempre `await Painel.rodarScript(CARD_ID, "script.sh", { CHAVE: valor })`.

## 3. Regras de Segurança de Backend & Scripts `.sh`
* **Whitelist no `manifest.json`:** Todo script chamado via `Painel.rodarScript` deve constar exatamente no array `"scripts"` do `manifest.json`.
* **Cofre AES-256-GCM + SHA-256:** Ao instalar um `.zip`, o núcleo Go define `chown root:root` e `chmod 0750` em todos os `.sh` e registra seus hashes SHA-256 em `/var/lib/meu-painel/integridade.enc`. Qualquer alteração posterior no disco bloqueia a execução imediatamente.
* **Variáveis de Ambiente Limpas:** O Go injeta apenas `PATH`, `LANG`, `LC_ALL`, `PARAM_<CHAVE>` e `<CHAVE>` (máximo 512 bytes, sem metacaracteres `` ` $ ; | & > < \n \r \0 ``).
* **Padrão Obrigatório nos `.sh`:**
  ```bash
  #!/usr/bin/env bash
  set -euo pipefail
  export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
  ```
* **Leitura Segura de Parâmetros:** Em blocos Python (`python3 - << 'PY'`), leia parâmetros exclusivamente via `os.environ.get("CHAVE", "")` e nunca por interpolação de string shell.
