# Guia de Desenvolvimento de Plugins — Meu Painel v1.0.0

## Estrutura Mínima Obrigatória
Todo plugin empacotado em `.zip` deve conter uma única pasta raiz com o `<id>` do plugin:

```text
<id>/
├── manifest.json
├── <id>.html
├── <id>.css
├── <id>.js
└── scripts/
    └── *.sh
```

## Regras de Contrato (Frontend e Backend)
1. **Elemento Raiz HTML (`<id>.html`):**
   - Deve começar e terminar com `<article class="card card-<id>"> ... </article>`.
   - Não utilizar atributos `style="..."` inline (bloqueados pela política CSP do servidor).
2. **Isolamento CSS (`<id>.css`):**
   - Prefixar todos os seletores com `.card-<id>` para evitar vazamento de estilos entre cards.
3. **Módulo JS (`<id>.js`):**
   - Exportar `export async function iniciarCard(elementoCard, Painel)`.
   - Usar `Painel.rodarScript(CARD_ID, "script.sh", { VAR: "valor" })` para executar ações privilegiadas e `Painel.abrirTerminalComComando(cmd)` para instalações interativas (`apt-get`).
4. **Scripts Shell (`scripts/*.sh`):**
   - Iniciar sempre com:
     ```bash
     #!/usr/bin/env bash
     set -euo pipefail
     export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
     ```
   - Declarar obrigatoriamente todos os arquivos `.sh` no array `"scripts"` do `manifest.json`.
   - Aplicar permissão de execução (`chmod +x scripts/*.sh`) antes de empacotar o `.zip`.
