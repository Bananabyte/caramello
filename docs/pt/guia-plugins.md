# Guia de Desenvolvimento de Plugins — Caramello

## 1. Estrutura Obrigatória de um Plugin
Todo plugin deve ser empacotado em um arquivo `<id>-v<versao>.zip` contendo uma única pasta raiz `<id>/`:

```text
meu-plugin/
├── manifest.json
├── meu-plugin.html
├── meu-plugin.css
├── meu-plugin.js
├── docs/                  # (Opcional) Manual Markdown para o Assistente IA
└── scripts/
    └── acao.sh            # Executado como root via /api/bridge/script
```

## 2. Contrato do `manifest.json`
```json
{
  "id": "meu-plugin",
  "nome": "Meu Plugin",
  "descricao": "Descrição curta exibida no gerenciador.",
  "versao": "1.1.0",
  "icone": "fa-solid fa-plug",
  "secao": "infra",
  "scripts": ["acao.sh"],
  "timeout_segundos": 30
}
```
* **`secao`:** `"metricas"` ou `"infra"`.
* **`timeout_segundos`:** Opcional (padrão `30`, máximo `300` para tarefas pesadas como inferência local de IA).

## 3. Regras de Segurança, Integridade e CSP
* **Zero código inline:** Não utilize `onclick="..."`, `style="..."` ou `<script>` dentro do `.html` do plugin; o cabeçalho `Content-Security-Policy` bloqueia execuções inline.
* **Integridade Criptográfica (AES-256-GCM + SHA-256):** Ao instalar via `.zip`, o Caramello define dono `root:root`, permissão `0750` nos scripts e registra o hash SHA-256 de cada arquivo em `scripts/` no cofre `/var/lib/caramello/integridade.enc` (ou `/var/lib/meu-painel/integridade.enc` em dev). **Nunca altere um `.sh`/`.py` diretamente no disco sem empacotar um novo `.zip` e reinstalá-lo pelo Gerenciador de Plugins**, caso contrário o runner bloqueará a execução por divergência de hash.
* **Sanitização de Parâmetros (`PARAM_*`):** Utilize sempre parâmetros nomeados (`PARAM_*`) validados no script shell/Python, sem interpolação direta de entrada do usuário. Evite caracteres especiais bloqueados pelo validador (como `&` ou apóstrofo `'`) em valores enviados via `Painel.rodarScript`.
* **Segredos e Chaves de API:** Plugins não devem armazenar chaves de API, tokens ou credenciais em `localStorage` ou no frontend. Dados sensíveis devem ser integrados ao cofre criptografado do backend (`SalvarSegredoCofre` / `LerSegredoCofre` em `system/integridade.go`) e injetados nos scripts via `PARAM_*` dentro de `system/bridge.go`.

## 4. Suporte a Internacionalização (`i18n`)
* **Dicionários Planos:** Todas as chaves em `system/ui/i18n/pt-BR.json` e `system/ui/i18n/en-US.json` devem ser **planas** na raiz do JSON (`"prefixo.chave": "valor"`), nunca objetos aninhados.
* **HTML Estático (`<id>.html`):**
  * Textos e botões: adicione `data-i18n="prefixo.chave"` (envolva o texto em `<span>` quando houver um ícone `<i class="..."></i>` interno).
  * Placeholders: adicione `data-i18n-placeholder="prefixo.chave"`.
  * Tooltips: adicione `data-i18n-title="prefixo.chave"` junto ao `title="..."`.
* **JavaScript Dinâmico (`<id>.js`):** Utilize o helper seguro para badges, mensagens vazias, tooltips clonados, confirmações e títulos dinâmicos de modais:
  ```javascript
  const tr = (chave, fallback) => window.Painel?.t?.(chave, fallback) || fallback;
  ```

---

## 8. Plugin Oficial de Integração: `fleet-agent`

O plugin opcional **`fleet-agent`** prepara qualquer instância do **Caramello** para ser descoberta e pareada ao **`caramello-hub`**:
1. Instala o serviço estático `/etc/avahi/services/caramello.service` divulgando `_caramello._tcp` na porta `8080` com a versão e o fingerprint SHA-256 do certificado TLS.
2. Gera tokens criptográficos temporários (validade de 5 minutos) salvos apenas em hash SHA-256 com permissão `0600` em `/etc/caramello/fleet-agent.json`.
