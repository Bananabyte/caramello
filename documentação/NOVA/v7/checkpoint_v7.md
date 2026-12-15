# Checkpoint do Projeto — Meu Painel v1.0.0

**Data de Atualização:** 14 de Dezembro de 2026
**Status Geral:** Fase 4 (Blindagem de Segurança Concluída -> Próximo: `systemd` e Pacote `.deb`)

## 1. Marcos Concluídos
* **Núcleo Go & Autenticação (Fase 1):** Servidor HTTPS nativo (`:8080`), login com sessão `HttpOnly` + `SameSite=Strict`, proteção CSRF, RBAC (`admin`, `operador`, `leitor`), bloqueio automático por tentativas falhas e log de auditoria em `/var/log/meu-painel-audit.log`.
* **Blindagem Criptográfica de Plugins (Fase 4 — Concluída):**
  * Novo módulo `system/integridade.go` implementando cofre autenticado **AES-256-GCM** (`/var/lib/meu-painel/integridade.enc`) e chave mestra de 256 bits (`/var/lib/meu-painel/.chave_integridade`, permissão `0600`).
  * Validação obrigatória de integridade **SHA-256**, dono `root` (`UID 0`) e permissões seguras (`0750`) em `system/bridge.go` antes de executar qualquer script `.sh`.
  * Isolamento total de ambiente (`cmd.Env` explícito) bloqueando variáveis herdadas (`LD_PRELOAD`, `BASH_ENV`) e limitando parâmetros a 512 bytes sem metacaracteres.
  * Ciclo automatizado em `system/plugins.go` (`InicializarIntegridade`, `RegistrarIntegridadePlugin` na instalação de `.zip` e `RemoverIntegridadePlugin` na remoção).
* **Cards Nativos (`home/cards/`):**
  * `sistema` (v1), `recursos` (v1), `processos` (v1), `armazenamento` (v1), `servicos` (v1), `docker` (v1) e `logs` (v2 — cabeçalho limpo, rodapé padronizado e exportação direta dos registros visíveis em `.txt`).
* **Plugins Externos (`plugins/cards/`):**
  * `rede` (v3 — `nmcli` + scan ARP), `usuarios` (v2), `bdados` (v2 — MariaDB/PostgreSQL), `shares` (v2 — Samba/NFS), `firewall` (v2 — UFW/firewalld), `maquinas` (v1 — VirtualBox), `webserver` (v4 — Nginx/Apache2/OpenLiteSpeed/Lighttpd) e `discos` (v2 — redesign completo com `/etc/fstab` via UUID, SWAP e bloqueio duplo de partições críticas).

## 2. Regras de Ouro Consolidadas
1. **Contrato Visual de Cards:** Todo card (nativo ou plugin) deve ter `<article class="card card-<id>">` como elemento raiz único no `.html`, cabeçalho limpo apenas com título/badge e botão de atualização (`🔄`), e botões de ação no rodapé.
2. **Modais Isolados & CSP:** Não usar atributos `style="..."` inline no HTML. Modais de plugins devem definir `.card-<id> .modal-overlay { position: fixed; inset: 0; ... }` no seu próprio CSS.
3. **Scripts Shell (`.sh`):** Sempre iniciar com `set -euo pipefail` e `export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"`, ler variáveis via `os.environ.get()` em blocos `python3 - << 'PY'` e evitar hífen no meio de colchetes regex (`[a-zA-Z0-9.-]`).
4. **Integridade em Desenvolvimento:** Ao editar manualmente qualquer `.sh` em `plugins/cards/` durante testes no servidor, remover `/var/lib/meu-painel/integridade.enc` e reiniciar o `./meu-painel` para atualizar a assinatura SHA-256.

## 3. Próximos Passos Imediatos (Finalização v1.0.0)
1. Criar o unit file oficial `/etc/systemd/system/meu-painel.service`.
2. Criar o script `empacotar-deb.sh` para gerar o instalador `meu-painel_1.0.0_amd64.deb`.
