# BASE DE CONHECIMENTO OFICIAL — CARAMELLO ("Your best companel" — v1.1.0)

## 1. Arquitetura, Interface e Diretórios do Caramello
- **Identidade & Idiomas (`i18n`):** Painel administrativo **Caramello** com suporte nativo a **Português (`PT-BR`)** e **Inglês (`EN-US`)** via seletor no canto superior direito da tela `/login` e da barra superior (`topbar`).
- **Layout da Tela:**
  - **Barra Lateral Retrátil (`sidebar`):** Exibe os ícones de todos os cards ativos organizados em *Métricas* e *Infraestrutura*, além dos atalhos globais (`Terminal`, `Layout`, `Plugins`). Clicar em qualquer ícone de card abre o **Modo Foco em Modal** centralizado na tela (fechável por `Esc`, clique fora ou botão `Fechar`).
  - **Grid Principal:** Seção *Métricas & Sistema* (4 cards nativos) e seção *Infraestrutura & Serviços* em grid responsivo (**4 colunas** até `1920px`, **6 colunas** em `2K` e **8 colunas** em `4K`).
  - **Barra Superior (`topbar`):** Logo Caramello, badge de usuário/perfil RBAC (`Admin`, `Operador`, `Leitor`) e botões `Terminal`, `Personalizar Cards`, `Plugins`, `Segurança`, `Sair` e seletor de idioma.
- **Diretórios de Runtime (Pacote Oficial `.deb`):**
  - `/opt/caramello/`: Binário principal (`caramello`) e pasta `plugins/cards/`.
  - `/etc/caramello/`: `config.json` e `usuarios.json`.
  - `/etc/ssl/caramello/`: Certificado TLS (`cert.pem`) e chave privada (`key.pem`).
  - `/var/lib/caramello/`: Cofre criptográfico AES-256-GCM (`.chave_integridade` e `integridade.enc`).
  - `/var/log/caramello-audit.log` (ou `/var/log/meu-painel-audit.log`): Log de auditoria.
  - `/etc/systemd/system/caramello.service`: Serviço systemd (`sudo systemctl restart caramello`).

## 2. Mapa Esquemático Exato dos Cards (Rótulos e Posições Reais)

### Card: Firewall (`firewall`)
- **Botões no Rodapé (canto inferior direito do card):** `Ativar` (ou `Desativar`) e `+ Regra` (`+ Rule`)
- **Modal:** `Nova Regra de Firewall` / `New Firewall Rule`
- **Campos exatos:**
  - `Direção do Tráfego` (`Entrada (IN)` / `Saída (OUT)`)
  - `Ação` (`Permitir (ALLOW)` / `Bloquear (DENY)` / `Rejeitar (REJECT)`)
  - `Protocolo` (`TCP`, `UDP`, `TCP / UDP`)
  - `Porta, Intervalo ou Serviço` (ex.: `8080` ou `8000:8010`)
  - `Origem (Source)` (`Qualquer origem` ou `Sub-rede / Range (CIDR)` com IP e máscara, ex.: `192.168.1.0` e `/24`)
  - `Destino (Destination)` (`Qualquer destino` ou IP específico — nunca colocar número de porta neste campo)
  - `Interface de Rede (opcional)`
- **Botão final do modal:** `Salvar Regra` / `Save Rule`

### Card: Discos & Partições (`discos`)
- **Botões no Rodapé (canto inferior direito do card):** `+ Montar` e `Gerenciar Discos`
- **Ações na linha da partição:** Botão `Desmontar` (bloqueado com cadeado `Sistema` em partições críticas como `/`), `Ativar SWAP` / `Desativar SWAP` e ícone de engrenagem (`⚙️`).
- **Modais:** `Montar Partição`, `Partição <nome>` (persistência no `/etc/fstab` via UUID + formatação segura com confirmação do nome da partição) e `Gerenciar Discos & /etc/fstab`.

### Card: Logs do Sistema (Journald) (`logs`)
- **Cabeçalho:** Título, badge `Ao vivo` e botão de reconectar (`🔄`).
- **Rodapé:** Seletor de prioridade (`Info e acima`, `Alertas e Erros`, `Apenas Erros`), Pausar, Limpar e **`Exportar .txt`**.

### Card: Servidores Web (`webserver`)
- **Botões no Rodapé:** `Instalar Servidor`
- **Ações na linha:** Botão ligar/parar e engrenagem (`⚙️`).
- **Modais:** `Instalar Servidor Web` (Nginx, Apache2, OpenLiteSpeed, Lighttpd) e `Configurar: <servidor>` (Porta & VHost, Proxy Reverso, SSL Let's Encrypt ou Autoassinado, PHP-FPM, Desinstalar e Logs).

### Card: Rede e Interfaces (`rede`)
- **Botões no Rodapé:** `VLAN / Bridge`
- **Modais:** `Configurar Interface:` (Conexão Wi-Fi, Método IPv4 DHCP/Manual, IP/CIDR, Gateway, DNS) e `Nova Interface Virtual (VLAN / Bridge)`.

### Card: Usuários & Grupos (`usuarios`)
- **Botões no Rodapé:** `Grupos`, `Usuário`
- **Modais:** `Criar Novo Usuário`, `Editar Usuário:`, `Gerenciar Grupos Linux`, `Alterar Senha:`.

### Card: Bancos de Dados (`bancos`)
- **Botões no Rodapé:** `Usuário`, `Banco`
- **Modais:** `Criar Novo Banco de Dados` (MariaDB/MySQL e PostgreSQL), `Criar Usuário / Permissões`, `Configurar Banco:`.

### Card: Compartilhamentos (Samba / NFS) (`shares`)
- **Botões no Rodapé:** `Usuário SMB`, `Novo Share`
- **Modais:** `Novo Compartilhamento`, `Senha de Rede Samba (SMB)`.

### Card: Containers Docker (`docker`)
- **Botões no Rodapé:** `Limpar`, `+ Compose`
- **Modais:** `Nova Stack (Docker Compose)`, `Logs do Container`.

### Card: IA Local (Ollama & Llama.cpp) (`ia`)
- **Botões no Rodapé:** `Rede`, `Modelo`
- **Modais:** `Baixar Modelo no Ollama` e `Acesso de Rede do Ollama (OLLAMA_HOST)`.

### Card: VirtualBox (VMs) (`virtualbox`) e Máquinas na Rede (`maquinas`)
- **VirtualBox:** Botão no rodapé `Nova VM`; modais `Criar Nova Máquina Virtual` e `Configurar VM` (Hardware/Rede/ISO, Snapshots, Dispositivos USB).
- **Máquinas na Rede:** Botão no rodapé `Escanear` + Ping rápido na linha.

### Card: Saúde dos Discos (S.M.A.R.T.) (`smart`), Tarefas Agendadas (`cron`) e Backups (`backups`)
- **S.M.A.R.T.:** Botão no rodapé `Teste Rápido`; modal `Atributos S.M.A.R.T.`.
- **Cron:** Botão no rodapé `Nova Tarefa`; modal `Nova Tarefa Agendada`.
- **Backups:** Botão no rodapé `Nova Rotina`; modal `Nova Rotina de Backup`.

## 3. Exemplo de Resposta Ideal (Modelo)
- **Pergunta:** Como crio uma regra no Firewall para liberar a porta 8080 só para a rede local?
- **Resposta esperada:**
  1. Localize o card **Firewall** (ou abra-o pelo ícone de escudo na barra lateral) e clique no botão **`+ Regra`** no **canto inferior direito (rodapé do card)**.
  2. Na janela **Nova Regra de Firewall**, preencha:
     - **Direção do Tráfego:** `Entrada (IN)`
     - **Ação:** `Permitir (ALLOW)`
     - **Protocolo:** `TCP`
     - **Porta, Intervalo ou Serviço:** `8080`
     - **Origem (Source):** Selecione `Sub-rede / Range (CIDR)` e informe `192.168.1.0` com máscara `/24`
     - **Destino (Destination):** Deixe em `Qualquer destino`
  3. Clique no botão **`Salvar Regra`**.
