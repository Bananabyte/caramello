export async function iniciarCard(elementoCard, Painel) {
  const CARD_ID = "webservers";

  const bannerDep = elementoCard.querySelector(".ws-banner-dep");
  const btnInstalarNginx = elementoCard.querySelector(".ws-btn-instalar-nginx");
  const btnInstalarApache = elementoCard.querySelector(".ws-btn-instalar-apache");

  const conteudo = elementoCard.querySelector(".ws-conteudo");
  const tbody = elementoCard.querySelector(".ws-lista");
  const msgFeedback = elementoCard.querySelector(".ws-feedback");
  const tplLinha = elementoCard.querySelector(".tpl-ws-linha");
  const btnAtualizar = elementoCard.querySelector(".ws-btn-atualizar");

  const COMANDOS_INSTALL = {
    nginx: "apt update && apt install -y nginx",
    apache2: "apt update && apt install -y apache2",
    openlitespeed: "wget -O - https://repo.litespeed.sh | bash && apt install -y openlitespeed"
  };

  function exibirFeedback(texto, isErro = false) {
    msgFeedback.textContent = texto;
    msgFeedback.classList.remove("oculto", "texto-erro", "texto-sucesso");
    msgFeedback.classList.add(isErro ? "texto-erro" : "texto-sucesso");
    setTimeout(() => {
      msgFeedback.classList.add("oculto");
    }, 6000);
  }

  async function controlarServidor(servidor, acao, botao) {
    if (acao === "stop") {
      if (!confirm(`Deseja realmente parar o servidor web '${servidor.nome}'?`)) {
        return;
      }
    }

    botao.disabled = true;
    try {
      const res = await Painel.rodarScript(CARD_ID, "controlar.sh", {
        SERVIDOR: servidor.id,
        ACAO: acao
      });
      if (!res.ok) {
        exibirFeedback(res.erro || `Falha ao executar ${acao} em ${servidor.nome}.`, true);
        return;
      }
      exibirFeedback(res.saida?.trim() || `${servidor.nome}: ${acao} executado.`);
      await carregarDados();
    } finally {
      botao.disabled = false;
    }
  }

  async function carregarDados() {
    const res = await Painel.rodarScript(CARD_ID, "listar.sh");
    if (!res.ok) {
      exibirFeedback(res.erro || "Erro ao consultar servidores web.", true);
      return;
    }

    let lista = [];
    try {
      lista = JSON.parse(res.saida || "[]");
    } catch (_) {
      exibirFeedback("Resposta inválida ao ler servidores web.", true);
      return;
    }

    const algumInstalado = lista.some((s) => s.instalado);
    if (!algumInstalado) {
      bannerDep.classList.remove("oculto");
      conteudo.classList.add("oculto");
      return;
    }

    bannerDep.classList.add("oculto");
    conteudo.classList.remove("oculto");

    tbody.replaceChildren();
    for (const srv of lista) {
      const clone = tplLinha.content.cloneNode(true);

      const tdServidor = clone.querySelector(".item-servidor");
      tdServidor.textContent = srv.nome;
      tdServidor.title = srv.versao ? `${srv.nome} (${srv.versao})` : srv.nome;

      const tdPortas = clone.querySelector(".item-portas");
      const infoDetalhe = srv.instalado
        ? (srv.portas || srv.versao || "-")
        : "Não instalado";
      tdPortas.textContent = infoDetalhe;
      tdPortas.title = infoDetalhe;

      const badgeStatus = clone.querySelector(".item-status");
      const btnInstalar = clone.querySelector(".item-btn-instalar");
      const btnStart = clone.querySelector(".item-btn-start");
      const btnRestart = clone.querySelector(".item-btn-restart");
      const btnStop = clone.querySelector(".item-btn-stop");

      if (!srv.instalado) {
        badgeStatus.textContent = "Ausente";
        badgeStatus.classList.add("badge-muted");
        btnInstalar.classList.remove("oculto");
        btnInstalar.addEventListener("click", () => {
          const cmd = COMANDOS_INSTALL[srv.id] || "";
          if (cmd) Painel.abrirTerminalComComando(cmd);
        });
      } else if (srv.ativo) {
        badgeStatus.textContent = "Ativo";
        badgeStatus.classList.add("badge-success");
        btnRestart.classList.remove("oculto");
        btnStop.classList.remove("oculto");
        btnRestart.addEventListener("click", () => controlarServidor(srv, "restart", btnRestart));
        btnStop.addEventListener("click", () => controlarServidor(srv, "stop", btnStop));
      } else {
        badgeStatus.textContent = "Parado";
        badgeStatus.classList.add("badge-danger");
        btnStart.classList.remove("oculto");
        btnStart.addEventListener("click", () => controlarServidor(srv, "start", btnStart));
      }

      tbody.appendChild(clone);
    }
  }

  btnInstalarNginx.addEventListener("click", () => {
    Painel.abrirTerminalComComando(COMANDOS_INSTALL.nginx);
  });

  btnInstalarApache.addEventListener("click", () => {
    Painel.abrirTerminalComComando(COMANDOS_INSTALL.apache2);
  });

  btnAtualizar.addEventListener("click", carregarDados);

  await carregarDados();
}
