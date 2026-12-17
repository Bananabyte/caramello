# CARAMELLO — Your best comPanel
> **Language:** English | [Português (BR)](../pt/sobre-caramello.md)

<h1>$\color{#ff9900}{\text{Technology can have personality too.}}$</h1>

<p><br></p>

## 1. Every Brazilian Has a Story with a "Caramelo"

In Brazil, the *vira-lata caramelo* (the beloved golden-caramel mixed-breed dog) is a cultural icon — friendly, resilient, present in every neighborhood, and synonymous with loyalty and warmth.

At the same time, *caramelo* carries the nostalgia of homemade milk-and-sugar sweets from childhood. Whether as a loyal dog or a fond memory, the word **caramelo** stands for familiarity, affection, and trust.

<p><br></p>

## 2. Meet Titi: The Inspiration Behind the Mascot

The mascot and soul of **Caramello** were inspired by **Titi**, the creator's own golden-cream mixed-breed dog.

Just like Titi is always nearby — keeping watch from the couch overlooking the mountains or rocking her yellow robot pajamas — Caramello was designed to be that exact kind of companion on your Linux server: faithful, lightweight, vigilant, and effortless to live with. A personal story distilled into a sharp, geometric brand mark.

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

## 3. comPanel: Panel + Companion

The tagline **Your best comPanel** blends *panel* and *companion*. Rather than a cold, bloated dashboard, Caramello acts as a reliable partner to manage, troubleshoot, and monitor Linux servers every day — without draining the very resources it is meant to oversee.

<p><br></p>

## 4. Why Caramello Exists & What You Gain

Traditional control panels often demand heavy runtimes (Node.js, PHP, extra databases, or dozens of background services), consume hundreds of megabytes of RAM at idle, and expose broad attack surfaces. **Caramello** solves this by design:

* **Ultra-Lightweight Single Go Binary (`~2.8 MB`):** Statically compiled (`CGO_ENABLED=0`) with all UI assets embedded (`//go:embed`), running with minimal CPU and memory footprint — from homelabs and Raspberry Pis to production VPS and bare-metal servers.
* **Cryptographic Integrity & Hardening:** Every plugin `.sh`/`.py` script is verified against an **AES-256-GCM + SHA-256** encrypted vault with strict `root:root` (`0750`) ownership enforcement, paired with zero-inline CSP, `HttpOnly` sessions, CSRF tokens, IP brute-force lockout, RBAC (`Admin`, `Operator`, `Viewer`), and immutable audit logs.
* **Modular Architecture Without Core Bloat:** 4 built-in native telemetry cards (`CPU`, `Memory`, `System`, `Live Journald Logs`) + **15 official `.zip` plugins** (`Network`, `Users`, `Disks`, `Firewall`, `Web Servers`, `Databases`, `Samba/NFS`, `Network Hosts`, `VirtualBox`, `Docker`, `S.M.A.R.T.`, `Cron`, `Backups + rclone`, `Local AI Ollama/Llama.cpp`, and `AI Assistant`).
* **Fluid Daily Workflow:** Native bilingual UI (`EN-US` & `PT-BR`), integrated Web Terminal (PTY), collapsible sidebar with **Modal Focus Mode**, and an adaptive **4 / 6 / 8-column** grid for Full HD, 2K, and 4K monitors.

<p><br></p>

## 5. Visual Identity

Built around Titi's geometric silhouette, balancing warmth with technical clarity:

<table>
<td width="460px">
<br><br>
Typography:<br>$\color{orange}{\text{Typography:}}$<br>
<sup>Primary: Noto Sans Arabic Bold <br> </sup>
<sup>Secondary: Noto Sans Mono Regular<br></sup>
$\color{orange}{\text{Color Palette:}}$<br>
<sup>White — `#FFFFFF`<br></sup>
<sup>Caramel Orange — `#D68600`<br></sup>
<sup>Accent Blue — `#2979FF`<br></sup>
<sup>Deep Navy — `#0B1120`<br><br></sup>
</td>
<td width="400px">
<p align="center">
  <img src="../../system/ui/img/logo-horizontal.svg" width="360px">
</p>
</td>
</table>

<p><br></p>

## 6. Why It Is Worth Checking Out

If you manage Linux servers and want an **open-source, auditable, single-binary panel** that installs in seconds via `.deb`, respects your hardware, and even includes a **bilingual AI Assistant** pre-loaded with the panel's own interface map, **Caramello** is built for you.

<h1>$\color{#ff9900}{\text{Caramello.}}$ $\color{#2979FF}{\text{Your best}}$ $\color{#FFFFFF}{\text{comPanel.}}$</h1>
