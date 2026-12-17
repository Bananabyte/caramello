Perfeito, agora com os arquivos reais em mãos eu já consigo apontar exatamente onde estão os 11 alertas do CodeQL e explicar o que cada um significa, sem chute.

## 1. Primeiro: os alertas citam `terminal-go.go`, mas seu arquivo é `terminal.go`

Na tela do CodeQL apareceu `system/.../terminal/terminal-go.go:88` e `:65`, `:146`. No conteúdo que você mandou o arquivo se chama `terminal.go` (pacote `terminal`, mesma lógica). Então os números de linha correspondem ao `terminal.go`:

| Alerta CodeQL | Linha real no `terminal.go` | O que é |
|---|---|---|
| #2 Critical — Command built from user-controlled sources | ~linha 88 | `exec.CommandContext(ctx, "/bin/bash", "-c", comando)` |
| #9 High — Uncontrolled data in path expression | ~linha 65 | `os.Stat(alvoLimpo)` no bloco `cd` |
| #10 High — Uncontrolled data in path expression | ~linha 146 | `resolverDiretorioTrabalho(req.Cwd)` / `os.Stat(limpo)` |

Isso bate exatamente com o código: o `terminal.go` recebe `req.Comando` e `req.Cwd` direto do JSON da requisição e passa direto pro `bash -c` e pro `os.Stat`.

## 2. Onde estão os 2 alertas Critical

### Critical #1 — `system/bridge.go` linha 142
No `bridge.go` que você mandou, a linha ~142 é:

```go
cmd := exec.CommandContext(ctx, caminhoScript)
```

O CodeQL marca isso porque `caminhoScript` é montado com `cardID` e `nomeScript` que vieram do usuário:

```go
caminhoScript, _ := filepath.Abs(filepath.Join(DiretorioPluginsExternos, cardID, "scripts", nomeScript))
```

Mesmo com as validações que você já tem (`regexNomeScript`, manifesto, `ValidarIntegridadeScript`), o CodeQL rastreia o fluxo de dados e vê entrada do usuário chegando no `exec.Command`. **Aqui o risco real é menor do que parece**, porque `nomeScript` é validado por regex e o manifesto só aceita scripts declarados. Mas o CodeQL não entende essa lógica de negócio.

**O que fazer para o alerta sumir (e ficar mais seguro de verdade):**
- Confirme que `nomeScript` é validado **antes** de `filepath.Join` (já é, mas o CodeQL às vezes não segue regex). 
- Use `filepath.Base(nomeScript)` e valide que o caminho final está dentro de `DiretorioPluginsExternos`:
  ```go
  base := filepath.Join(DiretorioPluginsExternos, cardID, "scripts")
  caminhoScript = filepath.Join(base, filepath.Base(nomeScript))
  if !strings.HasPrefix(caminhoScript, filepath.Clean(base)+string(os.PathSeparator)) {
      return nil, fmt.Errorf("caminho de script inválido")
  }
  ```
- Isso costuma ser suficiente para o CodeQL reconhecer o *sanitizer* e fechar o alerta.

### Critical #2 — `system/terminal/terminal.go` linha 88
Aqui é o problema real e mais grave:

```go
cmd := exec.CommandContext(ctx, "/bin/bash", "-c", comando)
```

`comando` vem direto de `req.Comando`, sem nenhuma validação. **Isso é execução remota de comandos por design** — o terminal é feito para isso, mas o CodeQL marca como Critical porque é uma injeção de comando clássica.

Você tem três caminhos:

1. **Aceitar o risco conscientemente** (é um terminal root autenticado, com RBAC e auditoria). Nesse caso, marque o alerta como "Won't fix" no GitHub com justificativa documentada. É uma decisão válida para um painel de administração.
2. **Restringir o terminal** para só executar comandos de uma allowlist (ex.: `df`, `uname`, `systemctl status`, `apt update`). Muda o produto, mas fecha o alerta.
3. **Isolar o terminal** em um container/sandbox com usuário não-root, e o endpoint só permitir comandos dentro do sandbox.

Para o Caramello, a opção 1 é a mais realista: o terminal já exige autenticação, RBAC, auditoria e `TerminalHabilitado` nas políticas. Documente isso no próprio alerta do GitHub.

## 3. Onde estão os 8 alertas High de Path Injection

### `system/integridade.go` (linhas 127, 168, 214, 218, 225)
Essas linhas são os `filepath.Join` e `os.Stat`/`os.Open` que usam `cardID` e `script`:

- `filepath.Join(DiretorioPluginsExternos, m.ID, "scripts", script)` (linha ~127, no loop de boot)
- `filepath.Join(dirPlugin, "scripts", script)` (linha ~168)
- `calcularSHA256Arquivo(caminho)` → `os.Open(caminho)` (linhas ~214/218/225)

O `cardID` vem de `ObterManifesto(cardID)` (catálogo) e `script` vem do manifesto, então na prática o risco é baixo. Mas o CodeQL vê `cardID` e `script` como dados externos.

**Correção recomendada:**
- Valide `cardID` com `regexIDCard` antes de qualquer `filepath.Join` dentro do `integridade.go`.
- Valide `script` com `regexNomeScript` também aqui (não só no `bridge.go`).
- Depois de montar o caminho, confirme que está dentro do diretório-base com `strings.HasPrefix`.

### `system/bridge.go:83` (High)
É a mesma linha do `filepath.Join(DiretorioPluginsExternos, cardID, "scripts", nomeScript)` que já comentamos. A correção do Critical #1 resolve esse também.

### `system/terminal/terminal.go:65` e `:146` (High)
- Linha 65: `os.Stat(alvoLimpo)` no bloco `cd`. O `alvo` vem de `req.Comando`, então é entrada do usuário.
- Linha 146: `resolverDiretorioTrabalho(req.Cwd)` → `os.Stat(limpo)`.

**Correção recomendada:** no terminal, `cd` e `cwd` são intencionalmente livres (é um terminal root). Se quiser fechar o alerta, restrinja o `cwd` a uma allowlist de diretórios (ex.: `/root`, `/etc`, `/var/log`, `/opt`) e valide com `filepath.Clean` + prefixo. Se decidir manter livre, marque como "Won't fix" junto com o Critical do terminal, documentando que é um terminal autenticado.

## 4. O alerta High de Clear-text Storage

`plugins/cards/assistente-ia/assistente-ia.js:270` — você não mandou esse arquivo, mas pelo contexto do plugin multi-provedor, é quase certo que seja chave de API salva em `localStorage`/`sessionStorage`.

**Correção recomendada:** mover as chaves para o backend (arquivo com permissão `0600`, dono `root`, ou no cofre AES que você já tem no `integridade.go`) e o frontend só envia o provedor/modelo; o backend faz a chamada. Se não quiser mexer agora, no mínimo não persista em `localStorage` — mantenha em memória.

## 5. Resumo prático do que corrigir primeiro

| Prioridade | Arquivo | Ação |
|---|---|---|
| 1 | `system/terminal/terminal.go:88` | Decidir: aceitar risco documentado (Won't fix) ou restringir allowlist/sandbox |
| 2 | `system/bridge.go:83` e `:142` | Adicionar validação de prefixo do caminho após `filepath.Join` + `filepath.Base` |
| 3 | `system/integridade.go` (5 linhas) | Validar `cardID` e `script` com regex + prefixo antes de `Join`/`Stat`/`Open` |
| 4 | `system/terminal/terminal.go:65,146` | Allowlist de `cwd` ou Won't fix documentado junto com o terminal |
| 5 | `plugins/cards/assistente-ia/assistente-ia.js:270` | Remover chave de API do `localStorage`; mover pro backend |

## 6. Uma observação importante

Você já tem uma boa base de segurança (regex de script, manifesto, integridade SHA-256, RBAC, auditoria). Os alertas do CodeQL são, em boa parte, **o CodeQL não conseguindo enxergar suas validações de negócio** — não necessariamente falhas reais. O trabalho agora é:

1. Tornar as validações visíveis ao CodeQL (prefixo de caminho, `filepath.Base`, allowlist).
2. Documentar no GitHub os que são risco aceito por design (terminal root autenticado).

Quer que eu te mande o patch exato para o `bridge.go` e o `integridade.go` (as duas correções de path que fecham 6 dos 8 High + o Critical do bridge)? Se sim, eu escrevo o diff pronto para você aplicar.