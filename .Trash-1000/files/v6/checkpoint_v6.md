# Checkpoint de Desenvolvimento — Meu Painel v1.0.0

## Estado Atual do Projeto
- **Versão alvo:** `v1.0.0` (Debian 13 / Trixie — Arquitetura Híbrida Go + HTML/CSS/ES Modules)
- **Fase atual:** Fase 4 (Polimento final, empacotamento `.deb` e serviço `systemd`)
- **Cards nativos validados:** `cpu`, `memoria`, `sistema`, `logs` (com exportação `.txt` e rodapé padronizado)
- **Plugins validados:** `rede` (v5), `maquinas` (v2), `firewall` (v3), `bdados` (v3), `shares` (v3), `docker` (v3), `webserver` (v4), `discos` (v2 — redesign completo com `fstab`, `swap` e travas de sistema)

## Lições Aprendidas e Regras Obrigatórias
1. **Ambiente `PATH` não-interativo em scripts `.sh`:** O backend Go executa scripts de plugins sem carregar o perfil interativo do shell. Todo script `.sh` deve iniciar com `export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"` e verificar caminhos absolutos (`/usr/sbin/...`, `/sbin/...`).
2. **Wrapper raiz dos plugins HTML:** O carregador do grid (`app.js`) extrai `doc.body.firstElementChild`. Todo arquivo `<card>.html` deve ter exatamente um elemento raiz `<article class="card card-<id>">`.
3. **Modais isolados por card:** Modais internos de plugins devem usar `.card-<id> .modal-overlay` com `position: fixed; inset: 0; z-index: 9999;` para centralizar sobre a viewport inteira, sem estilos inline (respeitando a política CSP).
4. **Whitelist de scripts e reinicialização:** Todo script `.sh` chamado via `Painel.rodarScript()` precisa estar declarado no array `"scripts"` do `manifest.json` do plugin, e o binário `./meu-painel` precisa ser reiniciado ao alterar `manifest.json` ou arquivos nativos em `home/cards/` (`//go:embed`).
5. **Regex no Python 3.13 (Debian 13):** Manter o hífen `-` sempre na última posição dentro de classes de caracteres (`r"^[a-zA-Z0-9.-]+$"`) e ancorar diretivas de configuração (`^\s*Diretiva`) para ignorar linhas comentadas com `#`.
6. **Segurança operacional em discos e VMs:** Partições críticas do sistema (`/`, `/boot`, `/usr`, `/var`, `/etc`, `/home`, `/opt`) são bloqueadas tanto na UI quanto nos scripts (`findmnt`), entradas persistentes no `/etc/fstab` usam `UUID=...` com `defaults,nofail`, e o card `maquinas` omite botão de exclusão de VM para evitar perda acidental.

## Próximos Passos (Conclusão da Fase 4)
1. Criar unidade `systemd` (`/etc/systemd/system/meu-painel.service`) para execução automática no boot.
2. Criar script de empacotamento Debian (`meu-painel_1.0.0_amd64.deb`).
3. Executar auditoria final de segurança (CSP, rate limiting no login e permissões de arquivos).
