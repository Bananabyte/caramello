# Estrutura de Diretórios — Caramello

```text
meu-painel/
├── main.go                          # Ponto de entrada, flags CLI e inicialização HTTPS
├── config/
│   └── auth.go                      # Sessões, CSRF, RBAC, TLS, whitelist pública (/ui/img, /ui/i18n)
├── system/
│   ├── server.go                    # Servidor HTTP/TLS, embed UI e rotas de API
│   ├── bridge.go                    # Ponte segura para execução de scripts com timeout configurável
│   ├── integridade.go               # Cofre criptográfico AES-256-GCM + SHA-256
│   ├── plugins.go                   # Validação de manifest.json e instalador .zip
│   └── ui/
│       ├── index.html               # Dashboard principal Caramello
│       ├── login.html               # Tela de autenticação
│       ├── app.js / login.js        # Orquestração da UI, layout e modais globais
│       ├── base.css / login.css     # Estilos globais compatíveis com CSP estrito
│       ├── img/                     # Logos SVG em curvas (favicon, logo-vertical, logo-horizontal)
│       ├── i18n/                    # Motor i18n.js + dicionários pt-BR.json e en-US.json
│       ├── sidebar/                 # Navegação retrátil e Modo Foco em Modal
│       └── terminal/                # Terminal Web integrado
├── home/cards/                      # Cards nativos embutidos (cpu, memoria, sistema, logs)
├── plugins/cards/                   # Plugins instaláveis via .zip (15 cards oficiais)
├── deploy/
│   ├── caramello.service / meu-painel.service
│   ├── empacotar-deb.sh             # Construtor do pacote caramello_1.0.0_amd64.deb
│   └── empacotar-plugins.sh         # Empacotador de plugins .zip + SHA256SUMS.txt
├── dist/                            # Artefatos gerados (.deb e plugins-zip/, ignorados no Git)
└── documentacao/                    # checkpoint.md, escopo.md, estrutura.md, guia-plugins.md
```
