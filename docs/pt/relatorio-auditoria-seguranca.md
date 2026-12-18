# Relatório de Auditoria de Segurança (SAST + SCA) — Caramello

**Repositório:** `BananaByte/caramello`  
**Branch analisada:** `main`  
**Ferramenta SAST:** GitHub CodeQL (Default setup)  
**Ferramenta SCA:** Dependabot (a ser ativado/verificado)  
**Data da análise:** 17 de Dezembro de 2026  
**Escopo:** Código Go (backend), JavaScript/CSS/HTML (frontend e plugins) e dependências (`go.mod` / `go.sum`)

---

## 1. Resumo Executivo

O GitHub CodeQL concluiu a primeira varredura do repositório e reportou **11 alertas abertos**:

| Severidade | Quantidade | Tipo principal |
|---|---:|---|
| 🔴 Critical | 2 | Command Injection (comandos construídos a partir de entrada do usuário) |
| 🟠 High | 9 | 8 Path Injection + 1 Clear-text Storage of Sensitive Information |
| 🟡 Medium / Low | 0 | — |

**Avaliação geral:** o projeto está em estágio inicial (v1.1.0) e os alertas críticos concentram-se exatamente nas áreas mais sensíveis do Caramello: o executor de scripts (`system/bridge.go`) e o Terminal Web (`system/terminal/terminal-go.go`). Como o painel executa ações como `root`, a correção dos 2 alertas **Critical** deve ser tratada como prioridade máxima antes de qualquer release pública mais ampla.

---

## 2. Alertas CodeQL (SAST)

### 2.1 🔴 Critical — Command built from user-controlled sources (2)

| # | Arquivo / Linha | Descrição |
|---:|---|---|
| #1 | `system/bridge.go:142` | Comando do sistema construído com dados controlados pelo usuário |
| #2 | `system/terminal/terminal-go.go:88` | Comando do sistema construído com dados controlados pelo usuário |

**Risco:** execução arbitrária de comandos no servidor. Em um painel que roda como `root`, isso equivale a comprometimento total da máquina.

**Recomendação:**
- Evitar `sh -c` / concatenação de strings em comandos.
- Usar `exec.Command(binário, arg1, arg2, ...)` com argumentos separados.
- Validar entradas com whitelist estrita (regex de caracteres permitidos).
- No terminal PTY, restringir o que pode ser executado ou isolar em sandbox/container.

---

### 2.2 🟠 High — Uncontrolled data used in path expression (8)

| # | Arquivo / Linha | Descrição |
|---:|---|---|
| #3 | `system/bridge.go:83` | Dados não controlados usados em expressão de caminho |
| #4 | `system/integridade.go:127` | Dados não controlados usados em expressão de caminho |
| #5 | `system/integridade.go:168` | Dados não controlados usados em expressão de caminho |
| #6 | `system/integridade.go:214` | Dados não controlados usados em expressão de caminho |
| #7 | `system/integridade.go:218` | Dados não controlados usados em expressão de caminho |
| #8 | `system/integridade.go:225` | Dados não controlados usados em expressão de caminho |
| #9 | `system/terminal/terminal-go.go:65` | Dados não controlados usados em expressão de caminho |
| #10 | `system/terminal/terminal-go.go:146` | Dados não controlados usados em expressão de caminho |

**Risco:** path traversal (`../`), leitura/escrita de arquivos fora do diretório permitido, possível bypass do cofre de integridade (`integridade.enc`) e de permissões `root:root`/`0750`.

**Recomendação:**
- Aplicar `filepath.Clean` e verificar se o caminho final está dentro de um diretório-base permitido (`strings.HasPrefix` com separador normalizado).
- Validar nomes de arquivos/scripts com whitelist (ex.: `^[a-zA-Z0-9._-]+$`).
- Nunca concatenar entrada do usuário diretamente em `filepath.Join` sem validação prévia.
- Garantir que `integridade.go` valide o caminho antes de ler/escrever no cofre criptográfico.

---

### 2.3 🟠 High — Clear text storage of sensitive information (1)

| # | Arquivo / Linha | Descrição |
|---:|---|---|
| #11 | `plugins/cards/assistente-ia/assistente-ia.js:270` | Armazenamento em texto claro de informação sensível |

**Risco:** chaves de API (OpenAI, Gemini, Groq, DeepSeek, etc.) ou tokens armazenados em `localStorage`/`sessionStorage` podem ser lidos por qualquer script da mesma origem (XSS ou extensão maliciosa).

**Recomendação:**
- Não persistir chaves de API no navegador.
- Manter apenas em memória ou armazenar no backend e fazer proxy das requisições pelo servidor.
- Se for inevitável, usar armazenamento criptografado e nunca `localStorage` em texto claro.

---

## 3. SCA — Dependabot

Na tela de configurações (`Settings → Advanced Security`), os seguintes itens estavam **Off**:

- Dependency graph
- Dependabot alerts
- Dependabot security updates

**Ação necessária:** ativar os três para que o SCA passe a monitorar `go.mod` / `go.sum` e abrir PRs automáticos de correção.

**Observação:** o `go.mod` atual declara apenas `golang.org/x/crypto` (além da biblioteca padrão). Ainda assim, dependências transitivas (`golang.org/x/sys`, `golang.org/x/net`, etc.) podem conter vulnerabilidades conhecidas.

---

## 4. Plano de Correção Priorizado

| Prioridade | Ação | Arquivos envolvidos |
|---|---|---|
| 1 | Corrigir os 2 Critical de Command Injection | `system/bridge.go:142`, `system/terminal/terminal-go.go:88` |
| 2 | Corrigir os 8 High de Path Injection | `system/integridade.go`, `system/bridge.go:83`, `system/terminal/terminal-go.go:65,146` |
| 3 | Corrigir o High de Clear-text Storage | `plugins/cards/assistente-ia/assistente-ia.js:270` |
| 4 | Ativar Dependabot (graph + alerts + security updates) | Configurações do GitHub |
| 5 | Reexecutar CodeQL após correções | Automático no próximo `push` |

---

## 5. Observações Finais

- O CodeQL **não corrige automaticamente**; ele apenas reporta. O Copilot Autofix já está ativado no repositório e pode sugerir patches nos alertas — revise antes de aplicar.
- Os alertas Critical estão alinhados com a arquitetura do Caramello (executor de scripts e terminal PTY como `root`), portanto não devem ser tratados como falsos positivos sem análise manual.
- Após as correções, verifique na aba **Security and quality** se os alertas foram fechados e se novos alertas surgiram.

---

## 6. Hardening de Produção: Conta de Serviço Dedicada (Least Privilege)

Por padrão, o pacote `.deb` configura o serviço `caramello.service` para rodar como `root` (`User=root`), garantindo compatibilidade imediata com os 15 plugins administrativos (particionamento de discos, firewall, gerenciamento de usuários Linux e serviços `systemd`).

Para ambientes corporativos ou de maior rigor operacional, recomenda-se aplicar o **Princípio do Menor Privilégio** no nível do sistema operacional, isolando o processo web em uma conta de serviço dedicada sem shell interativo:

1. **Criar o usuário de sistema dedicado:**
   ```bash
   sudo useradd --system --no-create-home --shell /usr/sbin/nologin caramello
   ```
2. **Ajustar posse dos diretórios do serviço (mantendo os scripts assinados sob `root`):**
   ```bash
   sudo chown -R caramello:caramello /etc/caramello /etc/ssl/caramello /var/lib/caramello
   sudo chown root:caramello /opt/caramello && sudo chmod 0750 /opt/caramello
   sudo touch /var/log/meu-painel-audit.log && sudo chown caramello:caramello /var/log/meu-painel-audit.log
   ```
3. **Configurar privilégio granular em `/etc/sudoers.d/caramello`:**
   ```bash
   echo 'caramello ALL=(root) NOPASSWD: /opt/caramello/plugins/cards/*/scripts/*.sh' | sudo tee /etc/sudoers.d/caramello
   sudo chmod 0440 /etc/sudoers.d/caramello
   ```
4. **Atualizar a unit `/etc/systemd/system/caramello.service`:**
   Alterar `User=root` e `Group=root` para `User=caramello` e `Group=caramello`, e reiniciar com `sudo systemctl daemon-reload && sudo systemctl restart caramello`.

---

## 7. Auditoria do Handshake Multi-Servidor (`system/fleet_pair.go`)

A rota pública `POST /api/fleet/pair` foi adicionada à lista de exceções de sessão (`config/auth.go`) por atuar como endpoint inicial de pareamento Zero-Trust:
* **Controles Aplicados:** Limite de payload (`4 KB`), entropia de 160 bits (`openssl rand -hex 20`), expiração estrita de 300 segundos, uso único (*one-time token*), comparação em tempo constante (`subtle.ConstantTimeCompare`) e armazenamento exclusivo de hashes SHA-256 (`0600`, `root:root`).

---

**Fim do relatório.**
