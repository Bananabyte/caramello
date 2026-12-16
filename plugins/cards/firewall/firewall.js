const tr = (k, fb) => window.Painel?.t?.(k, fb) || fb;
export async function iniciarCard(elementoCard, Painel) {
  const CARD_ID = "firewall";

  const bannerDep = elementoCard.querySelector(".fw-banner-dep");
  const btnInstalarUfw = elementoCard.querySelector(".fw-btn-instalar-ufw");
  const btnInstalarFirewalld = elementoCard.querySelector(".fw-btn-instalar-firewalld");
  const conteudo = elementoCard.querySelector(".fw-conteudo");

  const elMotor = elementoCard.querySelector(".fw-motor");
  const elPolitica = elementoCard.querySelector(".fw-politica");
  const elStatusBadge = elementoCard.querySelector(".fw-status-badge");

  const tbody = elementoCard.querySelector(".fw-lista");
  const msgVazio = elementoCard.querySelector(".fw-vazio");
  const msgFeedback = elementoCard.querySelector(".fw-feedback");
  const tplLinha = elementoCard.querySelector(".tpl-fw-linha");

  const btnToggleStatus = elementoCard.querySelector(".fw-btn-toggle-status");
  const txtToggle = elementoCard.querySelector(".fw-txt-toggle");
  const btnNovaRegra = elementoCard.querySelector(".fw-btn-nova-regra");
  const btnAtualizar = elementoCard.querySelector(".fw-btn-atualizar");

  // Modal Adicionar / Editar Regra
  const modalRegra = elementoCard.querySelector(".fw-modal-regra");
  const modalTitulo = elementoCard.querySelector(".fw-modal-titulo");
  const formRegra = elementoCard.querySelector(".fw-form-regra");
  const selectDirecao = elementoCard.querySelector(".fw-select-direcao");
  const selectAcao = elementoCard.querySelector(".fw-select-acao");
  const selectProto = elementoCard.querySelector(".fw-select-proto");
  const inputPorta = elementoCard.querySelector(".fw-input-porta");

  // Controles estruturados de Origem
  const selectOrigemTipo = elementoCard.querySelector(".fw-select-origem-tipo");
  const boxOrigem = elementoCard.querySelector(".fw-box-origem");
  const inputOrigemIp = elementoCard.querySelector(".fw-input-origem-ip");
  const selectOrigemMask = elementoCard.querySelector(".fw-select-origem-mask");

  // Controles estruturados de Destino
  const selectDestinoTipo = elementoCard.querySelector(".fw-select-destino-tipo");
  const boxDestino = elementoCard.querySelector(".fw-box-destino");
  const inputDestinoIp = elementoCard.querySelector(".fw-input-destino-ip");
  const selectDestinoMask = elementoCard.querySelector(".fw-select-destino-mask");

  const selectInterface = elementoCard.querySelector(".fw-select-interface");
  const modalErro = elementoCard.querySelector(".fw-modal-erro");
  const btnSalvarRegra = elementoCard.querySelector(".fw-btn-salvar-regra");

  let motorAtual = "";
  let firewallAtivo = false;
  let interfacesDisponiveis = [];
  let regraEditando = null;

  function mostrarFeedback(texto, isErro = false) {
    msgFeedback.textContent = texto;
    msgFeedback.classList.remove("oculto", "texto-erro", "texto-sucesso");
    msgFeedback.classList.add(isErro ? "texto-erro" : "texto-sucesso");
    setTimeout(() => msgFeedback.classList.add("oculto"), 5000);
  }

  function atualizarEstadoCampoPorta() {
    const ehIcmp = selectProto.value === "icmp";
    inputPorta.disabled = ehIcmp;
    if (ehIcmp) {
      inputPorta.value = "";
      inputPorta.placeholder = "Não aplicável ao ICMP";
    } else {
      inputPorta.placeholder = "Ex: 80, 443, 8000:8010 ou ssh";
    }
  }

  function atualizarVisibilidadeEndereco(selectTipo, boxEl, selectMask) {
    const tipo = selectTipo.value;
    if (tipo === "any") {
      boxEl.classList.add("oculto");
      selectMask.classList.add("oculto");
    } else if (tipo === "ip") {
      boxEl.classList.remove("oculto");
      selectMask.classList.add("oculto");
    } else {
      boxEl.classList.remove("oculto");
      selectMask.classList.remove("oculto");
    }
  }

  function preencherCamposEndereco(valorBruto, selectTipo, boxEl, inputIp, selectMask) {
    let limpo = String(valorBruto || "").trim();
    limpo = limpo.replace(/\((out|in|fwd)\)/gi, "").trim();
    limpo = limpo.replace(/^(out|in|fwd)\s+/i, "").trim();

    if (!limpo || limpo.toLowerCase() === "any" || limpo.toLowerCase() === "anywhere") {
      selectTipo.value = "any";
      inputIp.value = "";
      selectMask.value = "/24";
    } else if (limpo.includes("/")) {
      const [ipBase, bits] = limpo.split("/", 2);
      selectTipo.value = "cidr";
      inputIp.value = ipBase.trim();
      const maskNorm = "/" + bits.trim();
      const existeOpcao = Array.from(selectMask.options).some((o) => o.value === maskNorm);
      if (!existeOpcao) {
        const opt = document.createElement("option");
        opt.value = maskNorm;
        opt.textContent = maskNorm;
        selectMask.appendChild(opt);
      }
      selectMask.value = maskNorm;
    } else {
      selectTipo.value = "ip";
      inputIp.value = limpo;
      selectMask.value = "/24";
    }

    atualizarVisibilidadeEndereco(selectTipo, boxEl, selectMask);
  }

  function montarValorEndereco(selectTipo, inputIp, selectMask, rotuloCampo) {
    const tipo = selectTipo.value;
    if (tipo === "any") return "any";

    const ip = inputIp.value.trim().split("/")[0].trim();
    if (!ip) {
      throw new Error(`Informe o endereço IP de ${rotuloCampo}.`);
    }

    if (tipo === "ip") {
      return ip;
    }

    return `${ip}${selectMask.value}`;
  }

  function preencherSelectInterfaces(selecionada = "") {
    selectInterface.replaceChildren();
    const optTodas = document.createElement("option");
    optTodas.value = "";
    optTodas.textContent = tr("fw.iface_any", "Qualquer interface (Todas)");
    selectInterface.appendChild(optTodas);

    const lista = [...interfacesDisponiveis];
    if (selecionada && !lista.includes(selecionada)) {
      lista.push(selecionada);
    }

    for (const iface of lista) {
      const opt = document.createElement("option");
      opt.value = iface;
      opt.textContent = iface;
      selectInterface.appendChild(opt);
    }
    selectInterface.value = selecionada || "";
  }

  async function checarRequisitos() {
    const resp = await Painel.verificarDependencias(["ufw", "firewall-cmd"]);
    const deps = resp?.dependencias || {};
    const temUfw = Boolean(deps["ufw"]?.instalado);
    const temFirewalld = Boolean(deps["firewall-cmd"]?.instalado);

    if (!temUfw && !temFirewalld) {
      bannerDep.classList.remove("oculto");
      conteudo.classList.add("oculto");
      return false;
    }

    bannerDep.classList.add("oculto");
    conteudo.classList.remove("oculto");
    return true;
  }

  async function alternarRegraTemporaria(regra, botao) {
    const acao = regra.inativa ? "ativar" : "inativar";
    botao.disabled = true;
    try {
      const res = await Painel.rodarScript(CARD_ID, "alternar_regra.sh", {
        MOTOR: motorAtual,
        ACAO_REGRA: acao,
        ID_REGRA: String(regra.id || ""),
        DIRECAO: (regra.direcao || "in").toLowerCase(),
        ACAO: (regra.acao || "ALLOW").toLowerCase(),
        PORTA: regra.porta || "",
        PROTOCOLO: (regra.protocolo || "tcp").toLowerCase(),
        ORIGEM: regra.origem || "any",
        DESTINO: regra.destino || "any",
        INTERFACE: regra.interface || ""
      });
      if (!res.ok) {
        mostrarFeedback(res.erro || "Erro ao alterar estado da regra.", true);
        return;
      }
      mostrarFeedback(res.saida?.trim() || "Estado da regra atualizado.");
      await carregarDados();
    } finally {
      botao.disabled = false;
    }
  }

  async function removerRegra(regra, botao) {
    const alvoTxt = regra.protocolo === "icmp" ? "ICMP" : `${regra.porta}/${regra.protocolo}`;
    const desc = `${regra.acao} ${regra.direcao?.toUpperCase() || "IN"} ${alvoTxt}`;
    if (!confirm(`Remover permanentemente a regra '${desc}'?`)) return;

    botao.disabled = true;
    try {
      const res = await Painel.rodarScript(CARD_ID, "remover_regra.sh", {
        MOTOR: motorAtual,
        ID_REGRA: String(regra.id || ""),
        INATIVA: regra.inativa ? "1" : "0",
        PORTA: regra.porta || "",
        PROTOCOLO: regra.protocolo || ""
      });

      if (!res.ok) {
        mostrarFeedback(res.erro || "Erro ao remover regra.", true);
        return;
      }

      mostrarFeedback(res.saida?.trim() || "Regra removida.");
      await carregarDados();
    } finally {
      botao.disabled = false;
    }
  }

  function abrirModalNovaRegra() {
    regraEditando = null;
    modalTitulo.textContent = tr("fw.modal_nova", "Nova Regra de Firewall");
    btnSalvarRegra.textContent = tr("fw.salvar", "Salvar Regra");
    modalErro.classList.add("oculto");

    selectDirecao.value = "in";
    selectAcao.value = "allow";
    selectProto.value = "tcp";
    inputPorta.value = "";
    preencherCamposEndereco("any", selectOrigemTipo, boxOrigem, inputOrigemIp, selectOrigemMask);
    preencherCamposEndereco("any", selectDestinoTipo, boxDestino, inputDestinoIp, selectDestinoMask);
    preencherSelectInterfaces("");
    atualizarEstadoCampoPorta();

    modalRegra.classList.remove("oculto");
  }

  function abrirModalEditarRegra(regra) {
    regraEditando = regra;
    const tituloAlvo = regra.protocolo === "icmp" ? "ICMP" : (regra.porta || "Regra");
    modalTitulo.textContent = `Editar Regra (${tituloAlvo})`;
    btnSalvarRegra.textContent = "Salvar Alterações";
    modalErro.classList.add("oculto");

    const dirNorm = (regra.direcao || "in").toLowerCase();
    selectDirecao.value = dirNorm === "out" ? "out" : "in";

    const acaoNorm = (regra.acao || "ALLOW").toLowerCase();
    if (acaoNorm === "reject") {
      selectAcao.value = "reject";
    } else if (acaoNorm === "deny") {
      selectAcao.value = "deny";
    } else {
      selectAcao.value = "allow";
    }

    const protoNorm = (regra.protocolo || "tcp").toLowerCase();
    selectProto.value = ["tcp", "udp", "any", "icmp"].includes(protoNorm) ? protoNorm : "tcp";
    atualizarEstadoCampoPorta();

    if (selectProto.value !== "icmp") {
      inputPorta.value = regra.porta || "";
    }

    preencherCamposEndereco(regra.origem, selectOrigemTipo, boxOrigem, inputOrigemIp, selectOrigemMask);
    preencherCamposEndereco(regra.destino, selectDestinoTipo, boxDestino, inputDestinoIp, selectDestinoMask);
    preencherSelectInterfaces(regra.interface || "");

    modalRegra.classList.remove("oculto");
  }

  async function carregarDados() {
    const ok = await checarRequisitos();
    if (!ok) return;

    const res = await Painel.rodarScript(CARD_ID, "listar.sh");
    if (!res.ok) {
      mostrarFeedback(res.erro || "Erro ao ler regras do firewall.", true);
      return;
    }

    let dados = {};
    try {
      dados = JSON.parse(res.saida || "{}");
    } catch (_) {
      mostrarFeedback("Resposta inválida ao ler status do firewall.", true);
      return;
    }

    motorAtual = dados.motor || "ufw";
    firewallAtivo = Boolean(dados.ativo);
    interfacesDisponiveis = dados.interfaces || [];

    elMotor.textContent = motorAtual.toUpperCase();
    elPolitica.textContent = dados.politica || "N/A";

    elStatusBadge.classList.remove("badge-success", "badge-danger");
    if (firewallAtivo) {
      elStatusBadge.textContent = tr("fw.ativo", "Ativo");
      elStatusBadge.classList.add("badge-success");
      txtToggle.textContent = tr("fw.desativar", "Desativar");
      btnToggleStatus.classList.add("btn-danger");
    } else {
      elStatusBadge.textContent = tr("fw.inativo", "Inativo");
      elStatusBadge.classList.add("badge-danger");
      txtToggle.textContent = tr("fw.ativar", "Ativar");
      btnToggleStatus.classList.remove("btn-danger");
    }

    const regras = dados.regras || [];
    tbody.replaceChildren();

    if (regras.length === 0) {
      msgVazio.classList.remove("oculto");
      return;
    }
    msgVazio.classList.add("oculto");

    for (const r of regras) {
      const clone = tplLinha.content.cloneNode(true);
      const ehInativa = Boolean(r.inativa);
      const acaoUpper = (r.acao || "ALLOW").toUpperCase();
      const dirUpper = (r.direcao || "IN").toUpperCase();
      const protoUpper = (r.protocolo || "ANY").toUpperCase();

      const iconeEscudo = clone.querySelector(".item-escudo-icone");
      if (ehInativa) {
        iconeEscudo.classList.add("escudo-inativa");
        iconeEscudo.title = `${tr("fw.tip_escudo_inativa", "Regra temporariamente inativa")} (${acaoUpper} ${dirUpper})`;
      } else if (acaoUpper === "ALLOW" || acaoUpper === "LIMIT") {
        iconeEscudo.classList.add("escudo-allow");
        iconeEscudo.title = `${tr("fw.tip_escudo_allow", "Permitir")} (${acaoUpper} ${dirUpper})`;
      } else {
        iconeEscudo.classList.add("escudo-deny");
        iconeEscudo.title = `${tr("fw.tip_escudo_deny", "Bloquear/Rejeitar")} (${acaoUpper} ${dirUpper})`;
      }

      const elPorta = clone.querySelector(".item-porta");
      const elMeta = clone.querySelector(".item-meta");
      const textoPorta = protoUpper === "ICMP" ? "ICMP" : (r.porta || "any");
      elPorta.textContent = textoPorta;
      elPorta.title = textoPorta;

      const metaPartes = [`${dirUpper} • ${protoUpper}`];
      if (r.interface) metaPartes.push(`on ${r.interface}`);
      const textoMeta = metaPartes.join(" ");
      elMeta.textContent = textoMeta;
      elMeta.title = textoMeta;

      const elOrigem = clone.querySelector(".item-origem");
      const elDestino = clone.querySelector(".item-destino");
      const origTxt = r.origem || "any";
      const destTxt = r.destino || "any";
      elOrigem.textContent = origTxt;
      elOrigem.title = `${tr("fw.tip_origem", "Origem:")} ${origTxt}`;
      elDestino.textContent = `→ ${destTxt}`;
      elDestino.title = `${tr("fw.tip_destino", "Destino:")} ${destTxt}`;

      if (ehInativa) {
        elPorta.classList.add("regra-inativa-txt");
        elOrigem.classList.add("regra-inativa-txt");
        elDestino.classList.add("regra-inativa-txt");
      }

      const btnEditar = clone.querySelector(".item-btn-editar");
      btnEditar.title = tr("fw.tip_editar", "Editar regra");
      btnEditar.addEventListener("click", () => abrirModalEditarRegra(r));

      const btnPausar = clone.querySelector(".item-btn-pausar");
      const iconePausar = clone.querySelector(".item-pausar-icone");
      if (ehInativa) {
        btnPausar.classList.add("regra-pausada");
        btnPausar.title = tr("fw.tip_reativar_regra", "Regra inativa — Clique para reativar");
        iconePausar.classList.remove("fa-pause");
        iconePausar.classList.add("fa-play");
      } else {
        btnPausar.title = tr("fw.tip_inativar_regra", "Inativar regra temporariamente");
        iconePausar.classList.remove("fa-play");
        iconePausar.classList.add("fa-pause");
      }
      btnPausar.addEventListener("click", () => alternarRegraTemporaria(r, btnPausar));

      const btnRemover = clone.querySelector(".item-btn-remover");
      btnRemover.title = tr("fw.tip_remover", "Remover regra permanentemente");
      btnRemover.addEventListener("click", () => removerRegra(r, btnRemover));

      tbody.appendChild(clone);
    }
  }

  selectProto.addEventListener("change", atualizarEstadoCampoPorta);

  selectOrigemTipo.addEventListener("change", () => {
    atualizarVisibilidadeEndereco(selectOrigemTipo, boxOrigem, selectOrigemMask);
  });

  selectDestinoTipo.addEventListener("change", () => {
    atualizarVisibilidadeEndereco(selectDestinoTipo, boxDestino, selectDestinoMask);
  });

  btnInstalarUfw.addEventListener("click", () => {
    Painel.abrirTerminalComComando("apt update && apt install -y ufw");
  });

  btnInstalarFirewalld.addEventListener("click", () => {
    Painel.abrirTerminalComComando("apt update && apt install -y firewalld");
  });

  btnToggleStatus.addEventListener("click", async () => {
    const acao = firewallAtivo ? "desativar" : "ativar";
    if (acao === "ativar") {
      if (!confirm("ATENÇÃO: Certifique-se de que a porta SSH (22) e a porta do Meu Painel (8443) estão liberadas antes de ativar o firewall. Continuar?")) {
        return;
      }
    } else {
      if (!confirm("Deseja realmente desativar o firewall do servidor?")) return;
    }

    btnToggleStatus.disabled = true;
    try {
      const res = await Painel.rodarScript(CARD_ID, "alternar_status.sh", {
        MOTOR: motorAtual,
        ACAO: acao
      });
      if (!res.ok) {
        mostrarFeedback(res.erro || "Erro ao alterar estado do firewall.", true);
        return;
      }
      mostrarFeedback(res.saida?.trim() || "Status do firewall atualizado.");
      await carregarDados();
    } finally {
      btnToggleStatus.disabled = false;
    }
  });

  btnNovaRegra.addEventListener("click", abrirModalNovaRegra);

  for (const btn of elementoCard.querySelectorAll(".fw-fechar-modal")) {
    btn.addEventListener("click", () => modalRegra.classList.add("oculto"));
  }

  formRegra.addEventListener("submit", async (e) => {
    e.preventDefault();
    modalErro.classList.add("oculto");

    let origemFinal = "any";
    let destinoFinal = "any";
    try {
      origemFinal = montarValorEndereco(selectOrigemTipo, inputOrigemIp, selectOrigemMask, "Origem");
      destinoFinal = montarValorEndereco(selectDestinoTipo, inputDestinoIp, selectDestinoMask, "Destino");
    } catch (err) {
      modalErro.textContent = err.message;
      modalErro.classList.remove("oculto");
      return;
    }

    btnSalvarRegra.disabled = true;

    const payload = {
      MOTOR: motorAtual,
      DIRECAO: selectDirecao.value,
      ACAO: selectAcao.value,
      PROTOCOLO: selectProto.value,
      PORTA: selectProto.value === "icmp" ? "" : inputPorta.value.trim(),
      ORIGEM: origemFinal,
      DESTINO: destinoFinal,
      INTERFACE: selectInterface.value
    };

    try {
      let res;
      if (regraEditando) {
        res = await Painel.rodarScript(CARD_ID, "editar_regra.sh", {
          ...payload,
          ID_REGRA: String(regraEditando.id || ""),
          INATIVA: regraEditando.inativa ? "1" : "0",
          ANTIGA_PORTA: regraEditando.porta || "",
          ANTIGO_PROTOCOLO: regraEditando.protocolo || ""
        });
      } else {
        res = await Painel.rodarScript(CARD_ID, "adicionar_regra.sh", payload);
      }

      if (!res.ok) {
        modalErro.textContent = res.erro || "Erro ao salvar regra.";
        modalErro.classList.remove("oculto");
        return;
      }

      modalRegra.classList.add("oculto");
      mostrarFeedback(res.saida?.trim() || "Regra salva com sucesso.");
      await carregarDados();
    } finally {
      btnSalvarRegra.disabled = false;
    }
  });

  btnAtualizar.addEventListener("click", carregarDados);

  await carregarDados();
}
