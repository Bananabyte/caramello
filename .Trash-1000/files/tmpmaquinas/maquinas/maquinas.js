export async function iniciarCard(elementoCard, Painel) {
  const CARD_ID = "maquinas";

  const bannerDep = elementoCard.querySelector(".maq-banner-dep");
  const msgDep = elementoCard.querySelector(".maq-msg-dep");
  const btnInstalarDep = elementoCard.querySelector(".maq-btn-instalar-dep");
  const conteudo = elementoCard.querySelector(".maq-conteudo");
  const selectIface = elementoCard.querySelector(".maq-select-iface");
  const btnEscanear = elementoCard.querySelector(".maq-btn-escanear");
  const elTotal = elementoCard.querySelector(".maq-total");
  const elSubrede = elementoCard.querySelector(".maq-subrede");
  const tbody = elementoCard.querySelector(".maq-lista");
  const msgVazio = elementoCard.querySelector(".maq-vazio");
  const msgFeedback = elementoCard.querySelector(".maq-feedback");
  const tplLinha = elementoCard.querySelector(".tpl-maq-linha");

  let comandoInstalacao = "";
  let escaneando = false;

  function exibirFeedback(texto, isErro = false) {
    msgFeedback.textContent = texto;
    msgFeedback.classList.remove("oculto", "texto-erro", "texto-sucesso");
    msgFeedback.classList.add(isErro ? "texto-erro" : "texto-sucesso");
    setTimeout(() => {
      msgFeedback.classList.add("oculto");
    }, 6000);
  }

  function atualizarSelectInterfaces(interfaces, selecionada) {
    if (!Array.isArray(interfaces)) return;
    const valorAtual = selecionada || selectIface.value || "auto";
    selectIface.replaceChildren();

    const optAuto = document.createElement("option");
    optAuto.value = "auto";
    optAuto.textContent = "Auto (Rede Local)";
    selectIface.appendChild(optAuto);

    for (const iface of interfaces) {
      const opt = document.createElement("option");
      opt.value = iface;
      opt.textContent = iface;
      selectIface.appendChild(opt);
    }

    if ([...selectIface.options].some((o) => o.value === valorAtual)) {
      selectIface.value = valorAtual;
    }
  }

  async function checarRequisitos() {
    const resp = await Painel.verificarDependencias(["arp-scan"]);
    const dep = resp?.dependencias?.["arp-scan"];
    if (dep && !dep.instalado) {
      comandoInstalacao = dep.comando_install;
      msgDep.textContent = `Ferramenta '${dep.comando}' não instalada (pacote: ${dep.pacote_debian}).`;
      bannerDep.classList.remove("oculto");
      conteudo.classList.add("oculto");
      return false;
    }
    bannerDep.classList.add("oculto");
    conteudo.classList.remove("oculto");
    return true;
  }

  async function testarPing(ip, botao) {
    botao.disabled = true;
    try {
      const res = await Painel.rodarScript(CARD_ID, "pingar.sh", { IP: ip });
      if (!res.ok) {
        exibirFeedback(res.erro || `Falha ao pingar ${ip}.`, true);
        return;
      }
      exibirFeedback(res.saida?.trim() || `Host ${ip} respondeu ao ping.`);
    } finally {
      botao.disabled = false;
    }
  }

  async function carregarDados() {
    if (escaneando) return;
    const ok = await checarRequisitos();
    if (!ok) return;

    escaneando = true;
    btnEscanear.disabled = true;
    const iconeBtn = btnEscanear.querySelector("i");
    if (iconeBtn) iconeBtn.classList.add("fa-spin");

    try {
      const ifaceEscolhida = selectIface.value || "auto";
      const res = await Painel.rodarScript(CARD_ID, "listar.sh", {
        INTERFACE: ifaceEscolhida
      });

      if (!res.ok) {
        exibirFeedback(res.erro || "Erro ao escanear a rede local.", true);
        return;
      }

      let dados = { subrede: "N/A", interfaces: [], hosts: [] };
      try {
        dados = JSON.parse(res.saida || "{}");
      } catch (_) {
        exibirFeedback("Resposta inválida ao ler resultado do arp-scan.", true);
        return;
      }

      atualizarSelectInterfaces(dados.interfaces, dados.interface_usada);
      elSubrede.textContent = dados.subrede || "N/A";

      const hosts = Array.isArray(dados.hosts) ? dados.hosts : [];
      elTotal.textContent = String(hosts.length);

      tbody.replaceChildren();
      if (hosts.length === 0) {
        msgVazio.classList.remove("oculto");
        return;
      }
      msgVazio.classList.add("oculto");

      for (const host of hosts) {
        const clone = tplLinha.content.cloneNode(true);

        const tdIP = clone.querySelector(".item-ip");
        tdIP.textContent = host.ip;
        tdIP.title = host.ip;

        const tdHost = clone.querySelector(".item-host");
        tdHost.textContent = host.hostname || "Desconhecido";
        tdHost.title = host.hostname || "Desconhecido";

        const tdMac = clone.querySelector(".item-mac");
        tdMac.textContent = host.mac || "N/A";
        tdMac.title = host.mac || "N/A";

        const tdVendor = clone.querySelector(".item-vendor");
        tdVendor.textContent = host.fabricante || "Desconhecido";
        tdVendor.title = host.fabricante || "Desconhecido";

        const btnPing = clone.querySelector(".item-btn-ping");
        btnPing.addEventListener("click", () => testarPing(host.ip, btnPing));

        tbody.appendChild(clone);
      }
    } finally {
      escaneando = false;
      btnEscanear.disabled = false;
      if (iconeBtn) iconeBtn.classList.remove("fa-spin");
    }
  }

  btnInstalarDep.addEventListener("click", () => {
    if (comandoInstalacao) Painel.abrirTerminalComComando(comandoInstalacao);
  });

  btnEscanear.addEventListener("click", carregarDados);
  selectIface.addEventListener("change", carregarDados);

  await carregarDados();
}
