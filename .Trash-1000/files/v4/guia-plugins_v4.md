# Guia Oficial de Criação de Plugins — Meu Painel v1.0.0

## 1. Estrutura Obrigatória do Pacote `.zip`
Todo plugin deve ser compactado tendo sua pasta `<id>/` como diretório raiz:

```text
<id>/
├── manifest.json
├── <id>.html
├── <id>.css
├── <id>.js
└── scripts/
    ├── listar.sh
    └── acao.sh
```

Para gerar o `.zip` manualmente no servidor:
```bash
cd ~/meu-painel/plugins/cards
sudo chmod +x <id>/scripts/*.sh
zip -r ~/meu-painel/<id>.zip <id>/
```

## 2. Contrato do `manifest.json`
```json
{
  "id": "exemplo",
  "nome": "Nome Exibido no Card",
  "descricao": "Resumo curto da funcionalidade.",
  "icone": "fa-solid fa-cube",
  "grupo": "infra",
  "ativo_padrao": true,
  "ordem_padrao": 50,
  "scripts": ["listar.sh", "acao.sh"],
  "dependencias": ["binario_opcional"]
}
```
*Apenas os arquivos listados em `"scripts"` podem ser invocados pela Ponte de Sistema.*

## 3. Regras de Frontend (`<id>.html`, `<id>.css`, `<id>.js`)
- **Zero HTML em strings JS:** Utilize `<template>` no HTML e `tpl.content.cloneNode(true)` no JS, preenchendo valores com `.textContent`.
- **Zero CSS inline no JS:** Nunca use `el.style.display = ...`; alterne classes CSS (como `.oculto`).
- **Escopo CSS obrigatório:** Prefixar 100% dos seletores com `.card-<id>` para evitar vazamento de estilos entre cards.
- **Rodapé padronizado:** Manter o cabeçalho apenas com o botão de atualização e posicionar botões de criação/configuração no canto inferior direito do card.
- **Tabelas condensadas:** Coluna de status com ícone à esquerda (`verde` = ativo, `cinza rebaixado` = inativo) e células de 2 linhas (título em destaque + subtítulo `0.68rem`).

## 4. Regras de Backend (`scripts/*.sh`) e API `Painel`
- Exportar `PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"` no topo de todo script `.sh`.
- `Painel.rodarScript(cardId, scriptNome, paramsObj)` -> Retorna `{ ok, saida, erro }`. Os parâmetros chegam ao bash como `PARAM_<CHAVE>`.
- `Painel.verificarDependencias(["cmd1", "cmd2"])` -> Retorna status de instalação dos binários no servidor.
- `Painel.abrirTerminalComComando(comando)` -> Abre o Terminal Web preenchido com comando não-interativo pronto para execução.
- `Painel.lerArquivo(caminho)` -> Lê arquivos autorizados pelo backend.
