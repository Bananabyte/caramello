export async function iniciarCard(elementoCard, Painel) {
  const CARD_ID = "maquinas";
  const tr = (k, fb) => window.Painel?.t?.(k, fb) || fb;

  const bannerDep = elementoCard.querySelector(".maq-banner-dep");
  const msgDep = elementoCard.querySelector(".maq-msg-dep");
  const btnInstalarDep = elementoCard.querySelector(".maq-btn-instalar-dep");
  const conteudo = elementoCard.querySelector(".maq-conteudo");
  const selectIface = elementoCard.querySelector(".maq-select-iface");
  const btnEscanear = elementoCard.querySelector(".maq-btn-escanear");
  const btnAtualizar = elementoCard.querySelector(".maq-btn-atualizar");
  const elTotal = elementoCard.querySelector(".maq-total");
  const elSubrede = elementoCard.querySelector(".maq-subrede");
  const tbody = elementoCard.querySelector(".maq-lista");
  const msgVazio = elementoCard.querySelector(".maq-vazio");
  const msgFeedback = elementoCard.querySelector(".maq-feedback");
  const tplLinha = elementoCard.querySelector(".tpl-maq-linha");

  let comandoInstalacao = "DEBIAN_FRONTEND=noninteractive apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y arp-scan";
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
    optAuto.textContent = tr("maq.auto_rede", "Auto (Rede Local)");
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
      if (dep.comando_install) {
        comandoInstalacao = `DEBIAN_FRONTEND=noninteractive ${dep.comando_install}`;
      }
      msgDep.textContent = `Ferramenta '${dep.comando}' não instalada (pacote: ${dep.pacote_debian || "arp-scan"}).`;
      bannerDep.classList.remove("oculto");
      conteudo.classList.add("oculto");
      return false;
    }
    bannerDep.classList.add("oculto");
    conteudo.classList.remove("oculto");
    return true;
  }

  async function testarPing(ip, iconeEl, botao) {
    botao.disabled = true;
    try {
      const res = await Painel.rodarScript(CARD_ID, "pingar.sh", { IP: ip });
      if (!res.ok) {
        iconeEl.classList.remove("online");
        iconeEl.title = tr("maq.tip_inacessivel", "Inacessível ou bloqueando ICMP");
        exibirFeedback(res.erro || `${tr("maq.erro_ping", "Falha ao pingar")} ${ip}.`, true);
        return;
      }
      iconeEl.classList.add("online");
      iconeEl.title = "Online";
      exibirFeedback(res.saida?.trim() || `${tr("maq.ok_ping_1", "Host")} ${ip} ${tr("maq.ok_ping_2", "respondeu ao ping.")}`);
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
    btnAtualizar.disabled = true;
    const iconeTopo = btnAtualizar.querySelector("i");
    if (iconeTopo) iconeTopo.classList.add("fa-spin");

    try {
      const ifaceEscolhida = selectIface.value || "auto";
      const res = await Painel.rodarScript(CARD_ID, "listar.sh", {
        INTERFACE: ifaceEscolhida
      });

      if (!res.ok) {
        exibirFeedback(res.erro || tr("maq.erro_scan", "Erro ao escanear a rede local."), true);
        return;
      }

      let dados = { subrede: "N/A", interfaces: [], hosts: [] };
      try {
        dados = JSON.parse(res.saida || "{}");
      } catch (_) {
        exibirFeedback(tr("maq.erro_json", "Resposta inválida ao ler resultado do arp-scan."), true);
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

        const iconeHost = clone.querySelector(".item-icone-host");
        if (host.online !== false) {
          iconeHost.classList.add("online");
          iconeHost.title = host.local ? tr("maq.tip_local_online", "Este servidor (Online)") : tr("maq.tip_online", "Online (ARP ativo)");
        } else {
          iconeHost.title = tr("maq.tip_inativo", "Inativo");
        }

        const elIP = clone.querySelector(".item-ip");
        elIP.textContent = host.ip;
        elIP.title = host.ip;

        const elHost = clone.querySelector(".item-host");
        const nomeExibido = host.local
          ? `${host.hostname || tr("maq.este_servidor", "Este Servidor")} (local)`
          : (!host.hostname || host.hostname === "Desconhecido" ? tr("maq.desconhecido", "Desconhecido") : host.hostname);
        elHost.textContent = nomeExibido;
        elHost.title = nomeExibido;

        const elMac = clone.querySelector(".item-mac");
        elMac.textContent = host.mac || "N/A";
        elMac.title = host.mac || "N/A";

        const elVendor = clone.querySelector(".item-vendor");
        const fabTxt = !host.fabricante || host.fabricante === "Desconhecido" ? tr("maq.desconhecido", "Desconhecido") : (host.fabricante === "Servidor Local" ? tr("maq.servidor_local", "Servidor Local") : host.fabricante);
        elVendor.textContent = fabTxt;
        elVendor.title = fabTxt;

        const btnPing = clone.querySelector(".item-btn-ping");
        btnPing.title = tr("maq.tip_ping", "Testar conectividade (Ping)");
        btnPing.addEventListener("click", () => testarPing(host.ip, iconeHost, btnPing));

        tbody.appendChild(clone);
      }
    } finally {
      escaneando = false;
      btnEscanear.disabled = false;
      btnAtualizar.disabled = false;
      if (iconeTopo) iconeTopo.classList.remove("fa-spin");
    }
  }

  btnInstalarDep.addEventListener("click", () => {
    if (comandoInstalacao) Painel.abrirTerminalComComando(comandoInstalacao);
  });

  btnAtualizar.addEventListener("click", carregarDados);
  btnEscanear.addEventListener("click", carregarDados);
  selectIface.addEventListener("change", carregarDados);

  await carregarDados();
}
