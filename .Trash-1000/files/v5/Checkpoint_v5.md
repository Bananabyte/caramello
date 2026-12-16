# Meu Painel — Checkpoint Técnico & Lições Aprendidas

Este documento registra decisões técnicas validadas durante o desenvolvimento para evitar regressões em futuras alterações.

## 1. Segurança & Autenticação (Go)
- **Rotas Públicas no Middleware (`config/auth.go`):** Sempre incluir `/ui/base.css` junto com `/ui/reset.css`, `/ui/login.css` e `/ui/login.js` nas exceções anteriores à validação de sessão, caso contrário a tela de login recebe HTML (`text/html`) no lugar do CSS e o navegador bloqueia por MIME type estrito.
- **Migração de Credenciais (`config/config.go`):** O campo legado `senha_hash` é migrado automaticamente na primeira carga para o usuário `admin` dentro de `usuarios[]` e limpo do JSON após salvar.
- **Proteção contra Lockout:** O backend impede excluir ou desativar o último usuário com `perfil == "admin"` e `ativo == true`.
- **RBAC em Duas Camadas:** O middleware HTTP bloqueia `leitor` em qualquer requisição não-GET/HEAD e bloqueia `operador` em `/api/terminal/`, `/api/plugins`, `/api/config/`, `/api/usuarios`, `/api/seguranca/` e `/api/auditoria`. A UI (`app.js`) também oculta os botões correspondentes conforme `perfil`.

## 2. Ponte de Sistema & Scripts de Plugins
- **Payloads Complexos via Base64:** Como `system/bridge.go` bloqueia metacaracteres de shell (`;`, `|`, `&`, `$`, `` ` ``, `\n`) nos valores de `PARAM_*`, parâmetros que contêm YAML (`docker-compose.yml`), comandos cron ou senhas com símbolos devem ser codificados em Base64 no JS e decodificados dentro do script Bash/Python.
- **`PATH` Explícito nos Scripts:** Scripts `.sh` executados pelo serviço Go podem herdar um `PATH` mínimo sem `/usr/sbin` ou `/sbin`. Sempre declarar `export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"` no topo dos scripts.
- **Comandos Não-Interativos no Terminal Web:** O Terminal Web não aceita entrada interativa durante a execução. Todo comando enviado via `Painel.abrirTerminalComComando()` deve usar `DEBIAN_FRONTEND=noninteractive`, `-y`, `--noconfirm` ou `--non-interactive`.
- **Execução no Contexto do Usuário (`runuser`):** Ferramentas que armazenam estado por usuário (`VBoxManage` para VirtualBox e `rclone` para nuvem) devem ser invocadas via `runuser -u <usuario> -- ...` quando o painel roda como `root`.

## 3. Padrões Específicos de Pacotes Debian/Linux
- **VirtualBox no Debian 12/13:** O pacote `virtualbox` não existe nos repositórios oficiais do Debian Trixie/Bookworm. O instalador deve configurar a chave `oracle_vbox_2016.asc` e o repositório `download.virtualbox.org/virtualbox/debian $(lsb_release -cs) contrib` para instalar `virtualbox-7.1`.
- **PHP-FPM sem puxar Apache2:** Instalar com `apt-get install -y --no-install-recommends php-fpm` para evitar que o Debian instale o `apache2` automaticamente como dependência recomendada.
- **Remoção Limpa de Webservers:** Usar `apt-get purge -y` e remover diretórios residuais em `/etc/<servidor>` para que o `listar.sh` não detecte um servidor desinstalado como presente.
- **Interfaces de Rede sem NetworkManager:** Em servidores Debian configurados via `/etc/network/interfaces`, o `nmcli` reporta a placa como `unmanaged`. O `rede/scripts/listar.sh` deve cruzar `nmcli` com `ip link show up` e `ip -4 addr show`.

## 4. Padronização Visual dos Cards
- **Cabeçalho Limpo:** Apenas título com ícone à esquerda e botão de atualizar (`🔄`) à direita.
- **Rodapé Alinhado à Direita:** Botões principais de ação ficam no rodapé inferior direito (`flex: 1` no `.card-body` + `margin-top: auto` no rodapé do card).
- **Tabelas Condensadas em 2 Linhas:** Identificador principal em destaque na linha superior e metadado secundário (caminho, tipo, porta, hostname ou fabricante) na linha inferior em tamanho `0.68rem` e cor `--text-muted`.
