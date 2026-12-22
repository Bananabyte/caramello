<p align="center">
  <img src="system/ui/img/logo-horizontal.svg" alt="Caramello — Your best companel" width="400">
</p>

<p align="center">
  <strong>Lightweight, secure, single-binary Go administration and monitoring panel for Linux servers.</strong><br>
  <sub>Painel leve, seguro e modular em binário único Go para administração e monitoramento de servidores Linux.</sub>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-v1.1.1-f59e0b?style=flat-square" alt="Version v1.1.1">
  <img src="https://img.shields.io/badge/Go-Static_Binary-00ADD8?style=flat-square&logo=go&logoColor=white" alt="Go Static Binary">
  <img src="https://img.shields.io/badge/Platform-Linux-FCC624?style=flat-square&logo=linux&logoColor=black" alt="Linux">
  <img src="https://img.shields.io/badge/i18n-EN%20%7C%20PT--BR-3b82f6?style=flat-square" alt="i18n">
  <img src="https://img.shields.io/badge/License-Apache_2.0-D22128?style=flat-square" alt="License Apache 2.0">
</p>

<p align="center">
  <sup><a href="docs/en/checkpoint.md">[English Docs (EN)] </a> •
  <a href="docs/pt/checkpoint.md">[Documentação (PT-BR) </a> •
  <a href="https://github.com/Bananabyte/caramello/releases">[Download Releases] </a> •
  <a href="https://github.com/Bananabyte/caramello/blob/main/README.md#updatescolorgraytextatualiza%C3%A7%C3%B5es">[Updates (info)] </a>]•
  <a href="https://github.com/Bananabyte/caramello#license--creditscolorgraytextlicen%C3%A7a-e-cr%C3%A9ditos">[License & Credits] </a>•
  <a href="https://github.com/Bananabyte/caramello/blob/main/README.md#sponsors--hall-of-fame-colorgraytextpatrocinadores--hall-da-fama-">[Sponsors] </a> •
  <a href="https://github.com/Bananabyte/caramello/blob/main/docs/en/about-caramello.md">[Why Caramello?] </a></sup>
</p>

<p align="center">
  <img src="docs/screen01.png" alt="Caramello Dashboard Screenshot" width="960">
</p>

<p><br></p>
<h2>Overview<br><sup>$\color{gray}{\text{Visão Geral}}$</sup></h2>
    <h4>English 🇺🇸</h4>    
      <strong>Caramello</strong> (<em>"Your best companel"</em>) is a modular Linux server control panel compiled into a single static Go binary (<code>~2.8 MB</code>) with a zero-framework HTML5, CSS3, and native JavaScript ES Modules frontend.
      <ul>
        <li><strong>Zero Runtime Bloat:</strong> Embedded UI assets (<code>//go:embed</code>), native HTTPS/TLS, and <code>systemd</code> integration.</li>
        <li><strong>Cryptographic Plugin Security:</strong> Every <code>.sh</code> and <code>.py</code> script is verified against an <strong>AES-256-GCM + SHA-256</strong> vault with strict <code>root:root</code> (<code>0750</code>) ownership.</li>
        <li><strong>Strict Web Hardening:</strong> Zero-inline CSP, <code>HttpOnly</code> sessions, CSRF tokens, IP brute-force lockout, RBAC (<code>Admin</code>, <code>Operator</code>, <code>Viewer</code>), and audit logs.</li>
        <li><strong>Responsive &amp; Compact UI:</strong> Native <code>EN-US</code> / <code>PT-BR</code> localization, collapsible sidebar with <strong>Modal Focus Mode</strong>, integrated <strong>Web Terminal (PTY)</strong>, and adaptive <strong>4 / 6 / 8-column</strong> grid.</li>
      </ul>
  <h4>Português 🇧🇷</h4>
      <strong>Caramello</strong> (<em>"Your best companel"</em>) é um painel modular de administração de servidores Linux compilado em binário único Go (<code>~2,8 MB</code>) com frontend puro em HTML5, CSS3 e JavaScript ES Modules (zero frameworks).
      <ul>
        <li><strong>Zero Dependências Pesadas:</strong> Interface embutida (<code>//go:embed</code>), HTTPS/TLS nativo e integração <code>systemd</code>.</li>
        <li><strong>Segurança Criptográfica de Plugins:</strong> Todo script <code>.sh</code> e <code>.py</code> é validado contra um cofre <strong>AES-256-GCM + SHA-256</strong> com posse estrita <code>root:root</code> (<code>0750</code>).</li>
        <li><strong>Blindagem Web Estrita:</strong> CSP sem código inline, sessões <code>HttpOnly</code>, tokens CSRF, bloqueio contra força bruta, RBAC (<code>Admin</code>, <code>Operador</code>, <code>Leitor</code>) e auditoria.</li>
        <li><strong>Interface Responsiva &amp; Compacta:</strong> Tradução nativa <code>EN-US</code> / <code>PT-BR</code>, sidebar retrátil com <strong>Modo Foco em Modal</strong>, <strong>Terminal Web (PTY)</strong> e grid adaptativo de <strong>4 / 6 / 8         colunas</strong>.</li>
      </ul>
  
<p><br></p>
<h2>Built-in | Official Modules<br><sup>$\color{gray}{\text{Módulos Nativos | Plugins Oficiais}}$</sup></h2>

<table>
  <tr>
    <th>ID</th>
    <th>Module 🇺🇸</th>
    <th>Módulo 🇧🇷</th>
    <th>Summary / Resumo</th>
  </tr>
  <tr><td><code>cpu</code></td><td><strong>Processor (CPU)</strong></td><td><strong>Processador (CPU)</strong></td><td>Real-time core load &amp; load average / Carga em tempo real por núcleo</td></tr>
  <tr><td><code>memoria</code></td><td><strong>Memory (RAM)</strong></td><td><strong>Memória (RAM)</strong></td><td>Physical RAM &amp; Swap usage / Uso de RAM física e Swap</td></tr>
  <tr><td><code>sistema</code></td><td><strong>System &amp; Hardware</strong></td><td><strong>Sistema &amp; Hardware</strong></td><td>OS, kernel, uptime &amp; hardware / SO, kernel, tempo ligado e hardware</td></tr>
  <tr><td><code>logs</code></td><td><strong>System Logs (Journald)</strong></td><td><strong>Logs do Sistema (Journald)</strong></td><td>Live SSE log stream &amp; <code>.txt</code> export / Stream SSE ao vivo e exportação <code>.txt</code></td></tr>
  <tr><td><code>rede</code></td><td><strong>Network &amp; Interfaces</strong></td><td><strong>Rede e Interfaces</strong></td><td>IPv4, DNS, Wi-Fi, VLAN &amp; Bridge / IPv4, DNS, Wi-Fi, VLAN e Bridge</td></tr>
  <tr><td><code>usuarios</code></td><td><strong>Users &amp; Groups</strong></td><td><strong>Usuários &amp; Grupos</strong></td><td>Linux users, groups &amp; <code>sudo</code> / Usuários Linux, grupos e <code>sudo</code></td></tr>
  <tr><td><code>discos</code></td><td><strong>Disks &amp; Partitions</strong></td><td><strong>Discos &amp; Partições</strong></td><td><code>/etc/fstab</code> UUID mounts &amp; SWAP / Montagens UUID no <code>/etc/fstab</code> e SWAP</td></tr>
  <tr><td><code>firewall</code></td><td><strong>Firewall</strong></td><td><strong>Firewall</strong></td><td>UFW &amp; Firewalld rule manager / Gerenciador de regras UFW e Firewalld</td></tr>
  <tr><td><code>webserver</code></td><td><strong>Web Servers</strong></td><td><strong>Servidores Web</strong></td><td>Nginx, Apache, OLS, Lighttpd &amp; SSL / Nginx, Apache, OLS, Lighttpd e SSL</td></tr>
  <tr><td><code>bancos</code></td><td><strong>Databases</strong></td><td><strong>Bancos de Dados</strong></td><td>MariaDB/MySQL, PostgreSQL &amp; Redis / MariaDB/MySQL, PostgreSQL e Redis</td></tr>
  <tr><td><code>shares</code></td><td><strong>File Shares</strong></td><td><strong>Compartilhamentos</strong></td><td>Samba (SMB/CIFS) &amp; NFS exports / Compartilhamentos Samba e NFS</td></tr>
  <tr><td><code>maquinas</code></td><td><strong>Network Hosts</strong></td><td><strong>Máquinas na Rede</strong></td><td>ARP LAN scanner &amp; ICMP ping / Varredura ARP local e ping ICMP</td></tr>
  <tr><td><code>virtualbox</code></td><td><strong>Virtual Machines</strong></td><td><strong>Máquinas Virtuais</strong></td><td>VirtualBox headless, snapshots &amp; USB / VirtualBox headless, snapshots e USB</td></tr>
  <tr><td><code>docker</code></td><td><strong>Docker Containers</strong></td><td><strong>Containers Docker</strong></td><td>Compose stacks, containers &amp; logs / Stacks Compose, containers e logs</td></tr>
  <tr><td><code>smart</code></td><td><strong>Disk Health</strong></td><td><strong>Saúde dos Discos</strong></td><td>S.M.A.R.T. health &amp; self-tests / Diagnóstico S.M.A.R.T. e autotestes</td></tr>
  <tr><td><code>cron</code></td><td><strong>Scheduled Tasks</strong></td><td><strong>Tarefas Agendadas</strong></td><td>Crontab presets &amp; schedules / Agendamentos Crontab e atalhos</td></tr>
  <tr><td><code>backups</code></td><td><strong>Backups &amp; Snapshots</strong></td><td><strong>Backups &amp; Agendamento</strong></td><td><code>.tar.gz</code>, DB dumps &amp; <code>rclone</code> / Rotinas <code>.tar.gz</code>, dumps e <code>rclone</code></td></tr>
  <tr><td><code>ia</code></td><td><strong>Local AI</strong></td><td><strong>IA Local</strong></td><td>Ollama, Llama.cpp &amp; GPU models / Ollama, Llama.cpp e modelos GPU</td></tr>
  <tr><td><code>assistente-ia</code></td><td><strong>AI Assistant</strong></td><td><strong>Assistente IA</strong></td><td>Bilingual multi-provider AI chat / Chat técnico bilíngue multi-provedor</td></tr>
</table>

<p><br></p>
<h2>Quick Installation | Debian | Ubuntu<br><sup>$\color{gray}{\text{Instalação Rápida | Debian | Ubuntu}}$</sup></h2>

<h4>English 🇺🇸</h4>
      <p>Download the latest 
      <code>.deb</code> package and optional plugin <code>.zip</code> archives from <a href="https://github.com/Bananabyte/caramello/releases">Releases</a>:</p>
      <sup><pre lang="bash">wget https://github.com/Bananabyte/caramello/releases/download/v1.1.1/caramello_1.1.1_amd64.deb
        sudo dpkg -i caramello_1.1.1_amd64.deb
        sudo journalctl -u caramello -n 20</pre></sup>
      Open <code>https://&lt;SERVER-IP&gt;:8080</code> and upload additional plugin <code>.zip</code> files under <strong>Plugins</strong>.

<h4>Português 🇧🇷</h4>      
      <p>Baixe o pacote 
      <code>.deb</code> mais recente e os pacotes <code>.zip</code> opcionais em <a href="https://github.com/Bananabyte/caramello/releases">Releases</a>:</p>
      <sup><pre lang="bash">wget https://github.com/Bananabyte/caramello/releases/download/v1.1.1/caramello_1.1.1_amd64.deb
        sudo dpkg -i caramello_1.1.1_amd64.deb
        sudo journalctl -u caramello -n 20</pre></sup>
      Acesse <code>https://&lt;IP-DO-SERVIDOR&gt;:8080</code> e envie os arquivos <code>.zip</code> de plugins em <strong>Plugins</strong>.
    
<p><br></p>
<h2>License &amp; Credits<br><sup>$\color{gray}{\text{Licença e Créditos}}$</sup></h2>

<h4>English 🇺🇸</h4>
    <ul>
        <li><strong>Open-Source Core:</strong> Licensed under the <a href="LICENSE">Apache License 2.0</a> — the Caramello core will always remain free and open-source.</li>
        <li><strong>Commercial Plugins &amp; Contributions:</strong> Third-party developers are free to create and commercialize proprietary or open-source plugins (<a href="CONTRIBUTING.md">Contributing Guide</a>).</li>
        <li><strong>Attribution &amp; AI Partnership:</strong> Created by <strong>Marco Valadares (Bananabyte)</strong> (<code>marco@bananabyte.com.br</code> — Teresópolis, RJ, Brazil), inspired by <strong>Titi</strong>, in partnership with <strong>AI (Google Gemini)         </strong>. See <a href="NOTICE">NOTICE</a> for mandatory attribution terms.</li>
    </ul>

<h4>Português 🇧🇷</h4>
      <ul>
        <li><strong>Núcleo Open-Source:</strong> Licenciado sob a <a href="LICENSE">Apache License 2.0</a> — o núcleo do Caramello permanecerá sempre livre e de código aberto.</li>
        <li><strong>Plugins Comerciais &amp; Contribuições:</strong> Desenvolvedores terceiros têm total liberdade para criar e comercializar plugins proprietários ou abertos (<a href="CONTRIBUTING.md">Guia de Contribuição</a>).</li>
        <li><strong>Atribuição &amp; Parceria com IA:</strong> Criado por <strong>Marco Valadares (Bananabyte)</strong> (<code>marco@bananabyte.com.br</code> — Teresópolis, RJ, Brazil), inspirado na <strong>Titi</strong>, em parceria com <strong>IA (Google Gemini)            </strong>. Veja o arquivo <a href="NOTICE">NOTICE</a> para os termos obrigatórios de crédito.</li>
    </ul>


<p><br></p>
<h2>Sponsors &amp; Hall of Fame<br><sup> $\color{gray}{\text{Patrocinadores | Hall da Fama}}$ </sup></h2>

<h4>English 🇺🇸</h4>
      <strong>Support Caramello's development!</strong> Your sponsorship directly funds dedicated bare-metal test hardware, electricity bills, Titi's treats, and the upcoming <strong>Zero-Trust Multi-Server (v1.2.0)</strong> release.<br>
      <ul>
        <li><a href="https://github.com"><strong>Become a Sponsor on GitHub Sponsors</strong></a> (One-time tiers from <strong>$2</strong> to <strong>$100</strong>).</li>
        <li><strong>Hall of Fame ($100+ Backers):</strong> <em>Be the first supporter to have your name, handle, or company featured right here!</em></li>
      </ul>
<h4>Português 🇧🇷</h4>
      <strong>Apoie o desenvolvimento do Caramello!</strong> Seu patrocínio financia diretamente hardware dedicado para testes, a conta de luz, os petiscos da Titi e o desenvolvimento do <strong>Modo Multi-Servidor Zero-Trust (v1.2.0)</strong>.<br>
      <ul>
        <li><a href="https://github.com"><strong>Seja um Patrocinador no GitHub Sponsors</strong></a> (Apoios únicos de <strong>$2</strong> a <strong>$100</strong>).</li>
        <li><strong>Hall da Fama (Apoiadores $100+):</strong> <em>Seja o primeiro apoiador a ter seu nome, arroba ou empresa em destaque bem aqui!</em></li>
      </ul>

<p><br></p>
<h2>Documentation<br><sup>$\color{gray}{\text{Documentação}}$</sup></h2>

<h4>English 🇺🇸 (<code>docs/en/</code>)</h4>
        <a href="docs/en/about-caramello.md">About Caramello &amp; Titi (Manifesto)</a></br>
        <a href="docs/en/checkpoint.md">Project Checkpoint</a></br>
        <a href="docs/en/scope.md">Project Scope &amp; Roadmap</a></br>
        <a href="docs/en/structure.md">Directory Structure</a></br>
        <a href="docs/en/plugin-guide.md">Plugin Development Guide</a></br>
        <a href="docs/en/interface-map.md">Interface Map</a></br>
    
  <h4>Português 🇧🇷 (<code>docs/pt/</code>)</h4>
        <a href="docs/pt/sobre-caramello.md">Sobre o Caramello &amp; a Titi (Manifesto)</a></br>
        <a href="docs/pt/checkpoint.md">Checkpoint do Projeto</a></br>
        <a href="docs/pt/escopo.md">Escopo &amp; Roadmap</a></br>
        <a href="docs/pt/estrutura.md">Estrutura de Diretórios</a></br>
        <a href="docs/pt/guia-plugins.md">Guia de Desenvolvimento de Plugins</a></br>
        <a href="docs/pt/mapa-interface.md">Mapa da Interface</a></br>
<p><br></p>
<h2>Updates<br><sup>$\color{gray}{\text{Atualizações}}$</sup></h2>
<h4>Security (v1.1.1) 🇺🇸</h4>
<ul>
  <li>SAST/SCA: GitHub CodeQL + Dependabot enabled; Critical/High command and path injection alerts mitigated.</li>
  <li>Secrets Vault: AI Assistant API keys are stored in the AES-256-GCM vault (`/var/lib/meu-painel/integridade.enc`), never in browser `localStorage`.</li>
  <li>Web Terminal: authenticated `admin`-only PTY shell with `TerminalHabilitado` policy, CSRF, IP allowlist, TLS, and audit logging (`CAT=TERMINAL`, `ACAO=EXEC`).</li>
</ul>
<h4>Segurança (v1.1.1) 🇧🇷</h4>
<ul>
  <li>SAST/SCA: GitHub CodeQL + Dependabot ativados; alertas Critical/High de command e path injection mitigados.</li>
  <li>Cofre de Segredos: chaves de API do Assistente IA ficam no cofre AES-256-GCM (`/var/lib/meu-painel/integridade.enc`), nunca no `localStorage` do navegador.</li>
  <li>Terminal Web: shell PTY autenticado exclusivo para `admin`, com política `TerminalHabilitado`, CSRF, allowlist de IPs, TLS e registro de auditoria (`CAT=TERMINAL`, `ACAO=EXEC`).</li>
</ul>






