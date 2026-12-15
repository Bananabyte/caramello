# Escopo do Projeto — Caramello (antigo Meu Painel)

**Identidade Oficial:** Caramello — *"Your best companel"*
**Versão Atual:** 1.0.0 (Estável) -> Rumo à v1.1.0
**Sistema Alvo:** Debian 12 (Bookworm) / Debian 13 (Trixie) — Arquitetura `amd64`
**Stack:** Backend em Go (Standard Library + `golang.org/x/crypto`) | Frontend Vanilla HTML5, CSS3 e JavaScript ES Modules | Scripts de sistema em Bash + Python 3

---

## Visão Geral
O **Caramello** (*"Your best companel"*) é um painel de administração leve, seguro e modular para servidores Debian Linux. Projetado para consumir o mínimo de memória RAM (~6–20 MB em execução), oferece telemetria em tempo real, terminal web administrativo, gestão completa de infraestrutura e arquitetura extensível baseada em plugins `.zip` verificados criptograficamente.

---

## Roadmap & Status das Fases

### Fase 1 — Núcleo, Autenticação e Segurança Base [CONCLUÍDA]
* Servidor HTTPS nativo com geração automática de certificado TLS autoassinado.
* Sistema de login com senha inicial aleatória gerada no primeiro boot, sessões via cookie `HttpOnly; Secure; SameSite=Strict` e proteção CSRF.
* Controle de acesso baseado em perfis (**RBAC**): `admin`, `operador` e `leitor`.
* Defesa ativa contra força bruta (bloqueio automático de IP por tentativas falhas) e trilha de auditoria imutável.

### Fase 2 — Ponte de Sistema & Arquitetura de Plugins [CONCLUÍDA]
* Descoberta dinâmica de cards nativos (`//go:embed`) e plugins externos (`plugins/cards/`).
* Ponte segura (`system/bridge.go`) com higienização de parâmetros (`PARAM_*`), bloqueio de metacaracteres e timeout configurável (`timeout_segundos` no `manifest.json`).
* Instalador e desinstalador de plugins via upload de pacotes `.zip` com proteção contra *Zip Slip* e *Path Traversal*.
* **Cofre Criptográfico (`system/integridade.go`):** Assinatura **SHA-256** de todos os scripts `.sh` armazenada em manifesto criptografado com **AES-256-GCM**, garantindo execução apenas de scripts íntegros pertencentes a `root` (`0750`).

### Fase 3 — Cards Nativos & Plugins de Infraestrutura [CONCLUÍDA]
* **Cards Nativos:** `cpu`, `memoria`, `sistema`, `logs` (streaming SSE do `journalctl` com exportação em `.txt`).
* **Plugins Essenciais (inclusos no `.deb`):** `rede`, `usuarios`, `discos` (v2), `firewall`.
* **Plugins Opcionais (`.zip` avulsos):** `webserver` (v4), `bancos`, `shares`, `maquinas`, `virtualbox`, `docker`, `smart`, `cron`, `backups`, `ia`, `assistente-ia` (`v1.0.5`).

### Fase 3.5 — Padronização Visual, UX & Modo Foco [CONCLUÍDA]
* Unificação de cabeçalhos limpos (título, resumo e botão de atualização) e rodapés padronizados com ações contextuais.
* Centralização de modais com isolamento de CSS e remoção total de estilos inline para conformidade com CSP.
* **Modo Foco em Modal (`sidebar.js` / `sidebar.css`):** Expansão centralizada do card ativo ao clicar em seu ícone na barra lateral esquerda com outline azul, backdrop desfocado e fechamento via `Esc`, clique fora ou botão `Fechar`.

### Fase 4 — Empacotamento `.deb` & Serviço `systemd` (v1.0.0) [CONCLUÍDA]
* Unit oficial `systemd` (`meu-painel.service`) configurada para `/opt/meu-painel`.
* Script automatizado de build de pacote Debian (`deploy/empacotar-deb.sh`) gerando `meu-painel_1.0.0_amd64.deb` (~2,8 MB).
* Script de geração de pacotes `.zip` individuais (`deploy/empacotar-plugins.sh`) com `SHA256SUMS.txt`.
* Implantação e validação em hardware físico Debian 13 (`bbyte-srv02`).

### Fase 5 — Rebranding `Caramello` & Internacionalização `i18n` (v1.1.0) [EM ANDAMENTO]
1. **Identidade Visual & Rebranding (`Caramello` — *"Your best companel"*):**
   * Aplicação do logotipo SVG oficial, paleta refinada, títulos, serviço `caramello.service` e pacote `caramello_1.0.0_amd64.deb`.
2. **Suporte Multilíngue (`i18n`):**
   * Motor leve em JavaScript (`system/ui/i18n.js`) com dicionários JSON (`pt-BR.json`, `en-US.json`, extensível pela comunidade).
   * Tradução automática via atributos `data-i18n` no HTML e função `Painel.t()` no JS, preservando `pt-BR` como fallback nativo.
   * Aliases em inglês na API de plugins (`Painel.runScript`, `initCard`) para facilitar contribuições open-source internacionais.

### Fase 6 — Arquitetura Multi-Servidor / Cluster (v1.2.0 — Open Core) [PLANEJADA]
* Descoberta automática de nós na rede local via `mDNS` (`_caramello._tcp`) e cadastro remoto.
* Pareamento criptográfico Zero Trust (Token de uso único + *TLS Certificate Pinning*).
* Seletor de nós no cabeçalho superior permitindo alternar instantaneamente entre servidores mantendo a mesma interface single-server.
* Definição de licenciamento híbrido (*Open Core*): núcleo e plugins single-server sob licença open-source e módulo multi-servidor sob licença comercial/apoiador.
