# Mapa da Interface — Caramello ("Your best companel")

> **Idioma:** Português (BR) | [English](../en/interface-map.md)

## 1. Estrutura Global do Layout
* **Tela de Login (`/login`):**
  * Seletor de idioma no canto superior direito (`🇧🇷 PT-BR` / `🇺🇸 EN-US`) fixado em `top: 18px; right: 22px`.
  * Card de autenticação centralizado com `logo-vertical.svg`, campos de usuário/senha e alerta de bloqueio por força bruta.
* **Barra Superior (`topbar`):**
  * **Esquerda:** Logo horizontal (`logo-horizontal.svg`, `40px` de altura) + badge do usuário conectado e perfil RBAC (`Admin`, `Operador`, `Leitor`).
  * **Direita (`34px` de altura uniforme):** `Terminal` (PTY Web), `Personalizar Cards`, `Plugins`, `Segurança`, `Sair` e seletor de idioma (`margin-left: 14px` de espaçamento).
* **Barra Lateral Retrátil (`sidebar`):**
  * **Dimensões:** `44px` de largura recolhida / `240px` expandida (`logo-menu.svg` com `21px` de altura), ícones imóveis na horizontal e `31px` de altura por item.
  * **Modo Foco em Modal:** Ao clicar em qualquer ícone de card, o card abre centralizado na tela (`max-width: 1080px`, `inset: 0; margin: auto;`) com fundo escurecido e fechamento via `Esc` ou clique fora.

---

## 2. Seções do Dashboard & Grid Responsivo
* **Métricas & Sistema (`#grid-metricas`):** 4 cards nativos embutidos (`Processador (CPU)`, `Memória (RAM)`, `Sistema & Hardware`, `Logs do Sistema (Journald)`).
* **Infraestrutura & Serviços (`#grid-infra`):** Exibe todos os cards de plugins ativos em um grid responsivo:
  * Até `1920px` (Full HD): **4 colunas** por linha
  * `1921px` – `2560px` (2K): **6 colunas** por linha
  * Acima de `2560px` (4K): **8 colunas** por linha

---

## 3. Modais Globais
* **Personalizar Dashboard (`#modal-layout`):** Ativa, desativa ou reordena os cards entre *Métricas & Sistema*, *Infraestrutura & Serviços* e *Cards Ocultos*.
* **Gerenciar Plugins (`#modal-plugins`):** Instala novos pacotes `.zip` de plugins, diferencia cards nativos de externos e desinstala plugins externos.
* **Segurança, Acesso & Auditoria (`#modal-perfil`):**
  * *Minha Senha:* Altera a senha do usuário conectado (mínimo de 8 caracteres).
  * *Usuários do Painel:* Cria, edita ou exclui contas do painel e níveis RBAC (`Admin`, `Operador`, `Leitor`).
  * *Políticas de Defesa:* Configura limites de tentativas contra força bruta, lista de IPs/CIDRs permitidos, ativação do Terminal Web e desbloqueio de IPs banidos.
  * *Auditoria:* Visualizador filtrável em tempo real dos eventos de autenticação e segurança.
* **Terminal Web (`#terminal-container`):** Shell PTY interativo como `root` com atalhos rápidos de instalação. Acesso restrito ao perfil `admin`, condicionado à flag `TerminalHabilitado` nas Políticas de Defesa, com auditoria de cada comando executado (`CAT=TERMINAL`, `ACAO=EXEC`). Os alertas de command/path injection do CodeQL são aceitos por design (ver relatório de auditoria).

---

## 4. Cards de Plugins Oficiais (`plugins/cards/`)
1. **Rede e Interfaces (`rede`):** IPv4 DHCP/Estático, Gateway, DNS, busca/conexão Wi-Fi, VLAN (802.1Q) e Bridge.
2. **Usuários & Grupos (`usuarios`):** Ciclo de vida de usuários e grupos Linux, vínculo primário/secundário, privilégio `sudo`, troca de senha e bloqueio de conta.
3. **Discos & Partições (`discos`):** Inspeção de dispositivos de bloco, montagem persistente via UUID no `/etc/fstab`, controle de SWAP e formatação segura com confirmação nominal.
4. **Firewall (`firewall`):** Ativação/desativação de UFW / Firewalld e gerenciamento de regras de entrada/saída (Porta, Protocolo, Origem/Destino CIDR, Interface).
5. **Servidores Web (`webserver`):** Controle de serviço Nginx, Apache2, OpenLiteSpeed e Lighttpd, VHosts, Proxy Reverso, SSL Let's Encrypt / Autoassinado e PHP-FPM.
6. **Bancos de Dados (`bancos`):** Controle de serviço MariaDB/MySQL, PostgreSQL e Redis, criação de bancos (Charset/Collation), privilégios de usuários e `FLUSHALL` no Redis.
7. **Compartilhamentos (`shares`):** Exportações Samba (SMB/CIFS) e NFS, permissões por usuário/grupo e senhas de rede `smbpasswd`.
8. **Máquinas na Rede (`maquinas`):** Varredura ARP local (`arp-scan`), identificação de MAC/fabricante e ping ICMP rápido.
9. **Máquinas Virtuais (`virtualbox`):** Controle de energia headless do VirtualBox, ajustes de vCPU/RAM/Rede/ISO, snapshots e passthrough de dispositivos USB. *(Requer VT-x/AMD-V exposto ao host/VM.)*
10. **Containers Docker (`docker`):** Stacks Docker Compose (criar/editar/subir/parar/remover), ciclo de vida de containers, uso de CPU/RAM em tempo real, logs e limpeza (`prune`).
11. **Saúde dos Discos (`smart`):** Temperatura S.M.A.R.T., horas ligado, modal de atributos detalhados e autotestes curto/completo.
12. **Tarefas Agendadas (`cron`):** Gerenciamento do `crontab` com frequências pré-definidas, pausar/ativar e expressões personalizadas.
13. **Backups & Agendamento (`backups`):** Rotinas automatizadas `.tar.gz`, dumps de MariaDB/PostgreSQL, retenção local e sincronização na nuvem via `rclone`.
14. **IA Local (`ia`):** Instalação e controle de Ollama e Llama.cpp, detecção de GPU NVIDIA, download de modelos e exposição de rede (`OLLAMA_HOST`).
15. **Assistente IA (`assistente-ia`):** Assistente técnico bilíngue (`pt-BR` / `en-US`) multi-provedor (Ollama, Gemini, OpenAI/Groq/DeepSeek) com botões de copiar e executar no terminal. As chaves de API ficam no cofre AES-256-GCM do backend, nunca no `localStorage`.
