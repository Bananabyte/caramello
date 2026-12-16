# Escopo do Projeto — Meu Painel v1.0.0

## Objetivo
Painel de administração leve, modular e seguro para servidores Linux (Debian 13+), desenvolvido em **Go** (biblioteca padrão + `//go:embed`) e **JavaScript Vanilla (ES Modules)**, sem dependências pesadas de runtime (Node.js, Python web frameworks ou bancos externos).

## Fases do Desenvolvimento

### Fase 1 — Núcleo, Segurança HTTP e RBAC (Concluída)
* Servidor HTTPS nativo com TLS autoassinado automático.
* Autenticação baseada em cookies `HttpOnly; Secure; SameSite=Strict` + token CSRF em cabeçalho.
* Controle de acesso por perfis (`admin`, `operador`, `leitor`) e rate limiting contra força bruta.
* Registro de auditoria persistente em `/var/log/meu-painel-audit.log`.

### Fase 2 — Dashboard e Cards Nativos (Concluída)
* Grid responsivo de 2 colunas com personalização de ordem e visibilidade.
* Cards embutidos via `//go:embed`: `sistema`, `recursos`, `processos`, `armazenamento`, `servicos`, `docker` e `logs` (com exportação `.txt`).

### Fase 3 & 3.5 — Sistema de Plugins e Padronização Visual (Concluída)
* Instalador de plugins `.zip` com proteção contra *Zip Slip*, bloqueio de binários e whitelist de scripts no `manifest.json`.
* Padronização visual de todos os 8 plugins oficiais: `rede`, `usuarios`, `bdados`, `shares`, `firewall`, `maquinas`, `webserver` e `discos`.

### Fase 4 — Hardening Criptográfico e Empacotamento Debian (Em Andamento)
* **[Concluído]** Cofre de integridade criptografado **AES-256-GCM** (`/var/lib/meu-painel/integridade.enc`), verificação **SHA-256** antes de executar scripts `.sh`, enforcement de `root:root` (`0750`) e sanitização estrita de `cmd.Env`.
* **[Pendente]** Serviço `systemd` (`meu-painel.service`) para execução contínua em `/opt/meu-painel`.
* **[Pendente]** Empacotamento oficial `.deb` (`meu-painel_1.0.0_amd64.deb`) com scripts `postinst`, `prerm` e `postrm`.
