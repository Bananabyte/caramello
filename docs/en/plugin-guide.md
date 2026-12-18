# Plugin Development Guide — Caramello

> **Language:** English | [Português (BR)](../guia-plugins.md)

## 1. Mandatory Plugin Structure
Every plugin must be packaged as `<id>-v<version>.zip` containing a single root directory `<id>/`:

```text
my-plugin/
├── manifest.json
├── my-plugin.html
├── my-plugin.css
├── my-plugin.js
├── docs/                  # (Optional) Markdown manual for the AI Assistant
└── scripts/
    └── action.sh          # Executed as root via /api/bridge/script
```

## 2. `manifest.json` Contract
```json
{
  "id": "my-plugin",
  "nome": "My Plugin",
  "descricao": "Short description displayed in the plugin manager.",
  "versao": "1.1.0",
  "icone": "fa-solid fa-plug",
  "secao": "infra",
  "scripts": ["action.sh"],
  "timeout_segundos": 30
}
```
* **`secao`:** `"metricas"` or `"infra"`.
* **`timeout_segundos`:** Optional (default `30`, maximum `300` for heavy tasks such as local LLM inference).

## 3. Security, Integrity & CSP Rules
* **Zero Inline Code:** Never use `onclick="..."`, `style="..."`, or `<script>` tags inside plugin `.html` files; the strict `Content-Security-Policy` header blocks inline execution.
* **Cryptographic Integrity (AES-256-GCM + SHA-256):** Upon `.zip` installation, Caramello sets `root:root` ownership, `0750` permissions on scripts, and stores the SHA-256 hash of every file inside `scripts/` in the encrypted vault `/var/lib/caramello/integridade.enc` (or `/var/lib/meu-painel/integridade.enc` in dev). **Never edit a `.sh`/`.py` script directly on disk without repackaging a new `.zip` and reinstalling it via the Plugin Manager**, otherwise the script runner will block execution due to a hash mismatch.
* **Parameter Sanitization (`PARAM_*`):** Always use named environment parameters (`PARAM_*`) validated inside the shell/Python script without direct string interpolation of user input. Avoid special characters blocked by the validator (such as `&` or single quotes `'`) in values sent via `Painel.rodarScript`.
* **Secrets and API Keys:** Plugins must not store API keys, tokens, or credentials in `localStorage` or the frontend. Sensitive data must be integrated with the backend encrypted vault (`SalvarSegredoCofre` / `LerSegredoCofre` in `system/integridade.go`) and injected into scripts via `PARAM_*` inside `system/bridge.go`.

## 4. Internationalization (`i18n`) Support
* **Flat Dictionaries:** All keys in `system/ui/i18n/pt-BR.json` and `system/ui/i18n/en-US.json` must be **flat** at the JSON root (`"prefix.key": "value"`), never nested objects.
* **Static HTML (`<id>.html`):**
  * Text and buttons: add `data-i18n="prefix.key"` (wrap the text in a `<span>` whenever the element also contains an `<i class="..."></i>` icon).
  * Placeholders: add `data-i18n-placeholder="prefix.key"`.
  * Tooltips: add `data-i18n-title="prefix.key"` alongside `title="..."`.
* **Dynamic JavaScript (`<id>.js`):** Use the safe helper for badges, empty states, cloned tooltips, confirmation prompts, and dynamic modal titles:
  ```javascript
  const tr = (key, fallback) => window.Painel?.t?.(key, fallback) || fallback;
  ```

---

## 8. Official Fleet Integration Plugin: `fleet-agent`

The optional **`fleet-agent`** plugin prepares any **Caramello** instance to be discovered and paired with **`caramello-hub`**:
1. Registers `/etc/avahi/services/caramello.service` advertising `_caramello._tcp` on port `8080` with the node version and SHA-256 TLS certificate fingerprint.
2. Generates temporary cryptographic pairing tokens (5-minute TTL) stored strictly as SHA-256 hashes (`0600` permissions) in `/etc/caramello/fleet-agent.json`.
