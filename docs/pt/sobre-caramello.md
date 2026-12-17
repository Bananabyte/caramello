# CARAMELLO — Your best comPanel
> **Idioma:** Português (BR) | [English](../en/about-caramello.md)

<h1>$\color{#ff9900}{\text{Tecnologia também pode ter personalidade.}}$</h1>

<p><br></p>

## 1. Todo brasileiro tem uma história com um Caramelo

Pode ser aquele cachorro sem raça definida que aparece em todo lugar, conquista a vizinhança, vira meme, estrela campanhas e já ganhou até status de personagem da cultura brasileira. O vira-lata caramelo é um símbolo de afeto, presença constante e brasilidade que ultrapassou as fronteiras do país.

Mas caramelo também tem gosto de infância. Para quem cresceu entre as décadas de 1960 e 1980, a palavra traz lembranças afetivas: o doce caseiro, econômico, feito com leite talhado e açúcar, perfumado com cravo ou canela; o Pingo de Leite, os saquinhos de doces de Cosme e Damião e os inesquecíveis Caramelos de Leite.

Cachorro, doce ou lembrança: **caramelo** é uma palavra carregada de proximidade e confiança.

<p><br></p>

## 2. Conheça a Titi: a inspiração por trás do mascote

O personagem e a alma do **Caramello** foram inspirados na **Titi**, a vira-lata caramelo (de pelagem creme-dourada e olhar atento) do próprio criador do painel.

Assim como a Titi está sempre por perto — seja acompanhando o dia a dia no sofá com a serra ao fundo ou tirando onda de pijama amarelo —, o Caramello nasceu para ser exatamente isso no servidor: um companheiro fiel, leve, vigilante e fácil de conviver. Uma referência pessoal que ganhou forma em um símbolo geométrico, expressivo e cheio de personalidade.
<center>
  <table>
  <tr width="100%">
    <td align="center" width="16%"><img src="../titi01.jpeg" width="150"></td>
    <td align="center" width="16%"><img src="../titi02.jpeg" width="150"></td>
    <td align="center" width="16%"><img src="../titi03.jpeg" width="150"></td>
    <td align="center" width="16%"><img src="../titi04.jpeg" width="150"></td>
    <td align="center" width="16%"><img src="../titi05.jpeg" width="150"></td>
    <td align="center" width="16%"><img src="../titi06.jpeg" width="150"></td>
  </tr>
</table>
</center>

<p><br></p>

## 3. comPanel: Painel e Companheiro

A assinatura **Your best comPanel** une *panel* (painel) e *companion* (companheiro). Mais do que uma tela fria cheia de gráficos, a proposta é oferecer um parceiro confiável para administrar, diagnosticar e monitorar servidores Linux no dia a dia — sem burocracia e sem consumir os recursos da máquina que ele deveria proteger.

<p><br></p>

## 4. Por que o Caramello existe e quais ganhos ele entrega?

Painéis tradicionais de administração costumam exigir runtimes pesados (Node.js, PHP, bancos de dados extras ou dezenas de dependências), consomem centenas de megabytes de RAM em repouso e abrem superfícies de ataque complexas. O **Caramello** resolve isso na raiz:

* **Leveza Extrema (Binário Único Go `~2,8 MB`):** Compilado estaticamente (`CGO_ENABLED=0`) com toda a interface embutida (`//go:embed`), roda com consumo mínimo de CPU e memória — ideal desde um Raspberry Pi ou homelab até servidores bare-metal e VPS em produção.
* **Segurança Criptográfica de Verdade:** Todo script executado pelos plugins é blindado por um cofre **AES-256-GCM + SHA-256** com verificação de integridade e posse estrita `root:root` (`0750`), além de CSP zero-inline, sessões `HttpOnly`, tokens CSRF, proteção contra força bruta por IP, RBAC (`Admin`, `Operador`, `Leitor`) e log de auditoria imutável.
* **Modularidade Sem Inflar o Núcleo:** 4 cards nativos de telemetria (`CPU`, `Memória`, `Sistema`, `Logs ao vivo`) + **15 plugins oficiais** instaláveis via `.zip` sob demanda (`Rede`, `Usuários`, `Discos`, `Firewall`, `Web Servers`, `Bancos de Dados`, `Samba/NFS`, `Máquinas na Rede`, `VirtualBox`, `Docker`, `S.M.A.R.T.`, `Cron`, `Backups + rclone`, `IA Local Ollama/Llama.cpp` e `Assistente IA`).
* **Produtividade & Experiência Fluida:** Interface bilíngue nativa (`PT-BR` e `EN-US`), Terminal Web integrado (PTY), barra lateral retrátil com **Modo Foco em Modal** e grid responsivo adaptável a telas Full HD, 2K e 4K.

<p><br></p>

## 5. Identidade Visual

A identidade parte do desenho geométrico inspirado na Titi, equilibrando personalidade e precisão técnica:

<table>
<td width="460px">
<br><br>
$\color{orange}{\text{Tipografia:}}$<br>
<sup>  Primária: Noto Sans Arabic Bold<br> </sup>
<sup>  Secundária: Noto Sans Mono Regular</small><br></sup>
$\color{orange}{\text{Paleta Cromática:}}$<br>
<sup>Branco — `#FFFFFF`<br></sup>
<sup>Laranja Caramelo — `#D68600`<br></sup>
<sup>Azul Destaque — `#2979FF`<br></sup>
<sup>Azul-Marinho Profundo — `#0B1120`<br></sup>
<br>
</td>
<td width="400px">
<p align="center">
  <img src="../../system/ui/img/logo-horizontal.svg" alt="aplicação do logotipo horizontal" width="360px">
</p>
</td>
</table>

<p><br></p>

## 6. Por que vale a pena dar uma olhada?

Se você administra servidores Linux (Debian, Ubuntu ou derivados) e procura uma ferramenta **open-source, auditável, rápida de instalar via `.deb`**, que respeita o seu hardware e ainda traz um **Assistente IA bilíngue** que conhece cada tela do próprio painel, o **Caramello** foi feito para você.
<h1>$\color{#ff9900}{\text{Caramello.}}$ $\color{#2979FF}{\text{Your best}}$ $\color{#FFFFFF}{\text{comPanel.}}$</h1>
