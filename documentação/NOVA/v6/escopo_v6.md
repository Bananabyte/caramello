# Escopo do Projeto — Meu Painel v1.0.0

## Visão Geral
Painel web leve, autônomo e seguro para administração de servidores **Debian 13 (Trixie)**, desenvolvido com backend único em **Go** (sem dependências externas pesadas) e frontend modular em **HTML5, CSS3 e JavaScript ES Modules** com estética Dark UI.

## Fases de Entrega
- **Fase 1 (Concluída):** Núcleo Go, autenticação com sessão segura, TLS autoassinado, terminal web PTY e sistema de carregamento dinâmico de cards nativos e plugins.
- **Fase 2 (Concluída):** Cards nativos de monitoramento (`cpu`, `memoria`, `sistema`, `logs`) e primeiros plugins de infraestrutura (`rede` v5, `maquinas` v2, `firewall` v3).
- **Fase 3 (Concluída):** Plugins de serviços e armazenamento (`bdados` v3, `shares` v3, `docker` v3).
- **Fase 3.5 (Concluída):** Padronização visual de cabeçalhos (título + botão único de atualização) e rodapés de ação, além do redesign completo de `webserver` (v4), `logs` (exportação `.txt`) e `discos` (v2).
- **Fase 4 (Em andamento):**
  - Serviço `systemd` (`meu-painel.service`) com reinício automático.
  - Empacotamento oficial `.deb` (`dpkg-deb`) com scripts `postinst` e `prerm`.
  - Revisão final de segurança (CSP estrita sem `style` inline, rate limiting e proteção contra traversal).
