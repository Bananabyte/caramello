# MAPA ESQUEMÁTICO REAL DA INTERFACE — MEU PAINEL
Use EXCLUSIVAMENTE as posições e nomes de botões listados abaixo ao orientar o usuário:

## Card: Processador (CPU) 0.0% (id: `cpu`)

## Card: Logs do Sistema (Journal) Ao vivo (id: `logs`)
- **Botões no Rodapé (parte inferior):** `Exportar .txt`

## Card: Memória (RAM) 0.0% (id: `memoria`)

## Card: Sistema & Hardware N/A (id: `sistema`)
- **Botões no Rodapé (parte inferior):** `Gerenciar`
- **Janelas Modais disponíveis:** `Gerenciar Sistema`
- **Campos dos Formulários:** Nome da Máquina (Hostname), Grupo de Trabalho (Workgroup / Samba)

## Card: Backups & Agendamento (id: `backups`)
- **Botões no Rodapé (parte inferior):** `Nova Rotina`
- **Janelas Modais disponíveis:** `Nova Rotina de Backup`, `Resultado da Execução do Backup`
- **Campos dos Formulários:** Nome da Rotina (ex: sites-e-bancos), Pasta Local de Destino (onde salvar os .tar.gz), Pastas e Arquivos para Backup (um caminho por linha), MariaDB / MySQL (todos os bancos), PostgreSQL (todos os bancos), Remoto Configurado, Pasta na Nuvem, Frequência de Agendamento (Cron), Retenção Local (manter últimos N arquivos), Expressão Cron (minuto hora dia mês semana)

## Card: Bancos de Dados (id: `bancos`)
- **Botões no Rodapé (parte inferior):** `Usuário`, `Banco`
- **Janelas Modais disponíveis:** `Criar Novo Banco de Dados`, `Criar Usuário / Permissões`, `Configurar Banco:`
- **Campos dos Formulários:** Motor de Banco, Nome do Banco de Dados, Charset / Encoding, Collation (Ordenação), Usuário Dono (opcional — cria e vincula automaticamente), Senha do Usuário Dono, Nome do Usuário, Origem / Host, Senha do Usuário, Conceder Acesso ao Banco, Nível de Permissão, Usuário, Permissão, Senha (opcional p/ editar)

## Card: Tarefas Agendadas (Cron) (id: `cron`)
- **Botões no Rodapé (parte inferior):** `Nova Tarefa`
- **Janelas Modais disponíveis:** `Nova Tarefa Agendada`
- **Campos dos Formulários:** Frequência Rápida, Expressão Cron (minuto hora dia mês semana), Comando Shell, Descrição (opcional)

## Card: Discos &amp; Partições Carregando... (id: `discos`)
- **Botões no Rodapé (parte inferior):** `Montar Partição`, `Gerenciar Discos`
- **Janelas Modais disponíveis:** `Montar Partição`, `Partição`, `Gerenciar Discos &amp; /etc/fstab`
- **Campos dos Formulários:** Partição Disponível, Ponto de Montagem (Diretório), Montar automaticamente no boot (salvar no /etc/fstab via UUID), Digite o nome exato da partição ( ) para confirmar:

## Card: Containers Docker (id: `docker`)
- **Botões no Rodapé (parte inferior):** `Limpar`, `+ Compose`
- **Janelas Modais disponíveis:** `Nova Stack (Docker Compose)`, `Logs do Container`
- **Campos dos Formulários:** Nome da Stack (letras minúsculas, números e hífen), Conteúdo do docker-compose.yml

## Card: Firewall (id: `firewall`)
- **Botões no Rodapé (parte inferior):** `Ativar`, `Regra`
- **Janelas Modais disponíveis:** `Nova Regra de Firewall`
- **Campos dos Formulários:** Direção do Tráfego, Ação, Protocolo, Porta, Intervalo ou Serviço, Origem (Source), Destino (Destination), Interface de Rede (opcional)

## Card: IA Local (Ollama & Llama.cpp) (id: `ia`)
- **Botões no Rodapé (parte inferior):** `Rede`, `Modelo`
- **Janelas Modais disponíveis:** `Baixar Modelo no Ollama`, `Acesso de Rede do Ollama (OLLAMA_HOST)`
- **Campos dos Formulários:** Nome / Tag do Modelo (ex: qwen2.5:7b, llama3.1:8b, gemma3:4b), Modo de Escuta, Porta de Escuta

## Card: Máquinas na Rede (id: `maquinas`)
- **Botões no Rodapé (parte inferior):** `Escanear`

## Card: Rede e Interfaces (id: `rede`)
- **Botões no Rodapé (parte inferior):** `VLAN / Bridge`
- **Janelas Modais disponíveis:** `Configurar Interface:`, `Nova Interface Virtual (VLAN / Bridge)`
- **Campos dos Formulários:** Nome da Rede (SSID), Senha Wi-Fi (WPA/WPA2 — deixe vazio se aberta), Método IPv4, Endereço IP / Máscara (CIDR), Gateway Padrão, Servidores DNS (separados por vírgula), Tipo de Interface, Nome da Nova Interface, Interface Física Pai, ID da VLAN (1 a 4094)

## Card: Compartilhamentos (Samba / NFS) (id: `shares`)
- **Botões no Rodapé (parte inferior):** `Usuário SMB`, `Novo Share`
- **Janelas Modais disponíveis:** `Novo Compartilhamento`, `Senha de Rede Samba (SMB)`
- **Campos dos Formulários:** Protocolo, Caminho do Diretório no Servidor, Nome do Compartilhamento (Share), Acesso / Permissão, Usuários Permitidos (separados por vírgula), Grupo Permitido, Aplicar Dono/Grupo Linux na Pasta (chown opcional), Rede ou Host Permitido (CIDR / IP), Permissão NFS, Usuário Linux, Senha Samba

## Card: Saúde dos Discos (S.M.A.R.T.) (id: `smart`)
- **Botões no Rodapé (parte inferior):** `Teste Rápido`
- **Janelas Modais disponíveis:** `Atributos S.M.A.R.T.`

## Card: Usuários &amp; Grupos (id: `usuarios`)
- **Botões no Rodapé (parte inferior):** `Grupos`, `Usuário`
- **Janelas Modais disponíveis:** `Criar Novo Usuário`, `Editar Usuário:`, `Gerenciar Grupos Linux`, `Alterar Senha:`
- **Campos dos Formulários:** Nome de Usuário (login), Senha Inicial, Shell de Login, Grupos Secundários (separados por vírgula, opcional), Conceder privilégios de Administrador (grupo sudo), Privilégios de Administrador (sudo), Nova Senha, Confirmar Nova Senha

## Card: VirtualBox (VMs) (id: `virtualbox`)
- **Botões no Rodapé (parte inferior):** `Nova VM`
- **Janelas Modais disponíveis:** `Criar Nova Máquina Virtual`, `Configurar VM`
- **Campos dos Formulários:** Nome da VM, Tipo de Sistema Operacional, Núcleos de CPU (vCPU), Memória RAM (MB), Disco Virtual VDI (GB), Modo de Rede, Interface Física (Bridge), Imagem ISO de Instalação (opcional), Porta VRDE / Acesso Remoto (0 = desativar), vCPUs, Porta VRDE (0 = off), Imagem ISO no Drive Óptico (deixe vazio para ejetar)

## Card: Servidores Web (id: `webserver`)
- **Botões no Rodapé (parte inferior):** `Instalar Servidor`
- **Janelas Modais disponíveis:** `Instalar Servidor Web`, `Configurar:`, `Logs:`
- **Campos dos Formulários:** Porta de Escuta HTTP, Document Root (Diretório Raiz), Domínio / Server Name (opcional), Arquivo Padrão (DirectoryIndex), Domínio Público, Destino Interno (Host:Porta), Tipo de Certificado, Domínio ou IP, E-mail para Let's Encrypt
