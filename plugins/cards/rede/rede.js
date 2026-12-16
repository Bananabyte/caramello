export async function iniciarCard(elementoCard, Painel) {
  const CARD_ID = "rede";
  const tr = (k, fb) => window.Painel?.t?.(k, fb) || fb;

  const bannerDep = elementoCard.querySelector(".rede-banner-dep");
  const msgDep = elementoCard.querySelector(".rede-msg-dep");
  const btnInstalarDep = elementoCard.querySelector(".rede-btn-instalar-dep");
  const conteudo = elementoCard.querySelector(".rede-conteudo");
  const elHostname = elementoCard.querySelector(".rede-hostname");
  const elGateway = elementoCard.querySelector(".rede-gateway");
  const tbody = elementoCard.querySelector(".rede-lista");
  const msgVazio = elementoCard.querySelector(".rede-vazio");
  const msgFeedback = elementoCard.querySelector(".rede-feedback");
  const tplLinha = elementoCard.querySelector(".tpl-rede-linha");

  const btnAtualizar = elementoCard.querySelector(".rede-btn-atualizar");
  const btnNovaVirtual = elementoCard.querySelector(".rede-btn-nova-virtual");

  // Modal IP + Wi-Fi
  const modalIP = elementoCard.querySelector(".rede-modal-ip");
  const formIP = elementoCard.querySelector(".rede-form-ip");
  const modalIfaceNome = elementoCard.querySelector(".rede-modal-iface-nome");
  const inputIface = elementoCard.querySelector(".rede-input-iface");
  const inputCon = elementoCard.querySelector(".rede-input-con");
  const selectMetodo = elementoCard.querySelector(".rede-select-metodo");
  const camposEstatico = elementoCard.querySelector(".rede-campos-estatico");
  const inputIP = elementoCard.querySelector(".rede-input-ip");
  const inputGateway = elementoCard.querySelector(".rede-input-gateway");
  const inputDNS = elementoCard.querySelector(".rede-input-dns");
  const erroModalIP = elementoCard.querySelector(".rede-modal-ip-erro");
  const botoesFecharIP = elementoCard.querySelectorAll(".rede-fechar-modal-ip");

  // Elementos Wi-Fi dentro do Modal
  const secaoWifi = elementoCard.querySelector(".rede-secao-wifi");
  const btnScanWifi = elementoCard.querySelector(".rede-btn-scan-wifi");
  const elWifiSsidAtual = elementoCard.querySelector(".rede-wifi-ssid-atual");
  const wrapWifiLista = elementoCard.querySelector(".rede-wifi-lista-wrap");
  const listaWifi = elementoCard.querySelector(".rede-wifi-lista");
  const tplWifiItem = elementoCard.querySelector(".tpl-rede-wifi-item");
  const inputWifiSsid = elementoCard.querySelector(".rede-input-wifi-ssid");
  const inputWifiSenha = elementoCard.querySelector(".rede-input-wifi-senha");
  const btnConectarWifi = elementoCard.querySelector(".rede-btn-conectar-wifi");

  // Modal Virtual (VLAN / Bridge)
  const modalVirtual = elementoCard.querySelector(".rede-modal-virtual");
  const formVirtual = elementoCard.querySelector(".rede-form-virtual");
  const selectVirtualTipo = elementoCard.querySelector(".rede-select-virtual-tipo");
  const inputVirtualNome = elementoCard.querySelector(".rede-input-virtual-nome");
  const grupoPai = elementoCard.querySelector(".rede-grupo-pai");
  const selectVirtualPai = elementoCard.querySelector(".rede-select-virtual-pai");
  const grupoVlanID = elementoCard.querySelector(".rede-grupo-vlan-id");
  const inputVlanID = elementoCard.querySelector(".rede-input-vlan-id");
  const erroModalVirtual = elementoCard.querySelector(".rede-modal-virtual-erro");
  const botoesFecharVirtual = elementoCard.querySelectorAll(".rede-fechar-modal-virtual");

  let comandoInstalacao = "";
  let interfacesAtuais = [];
  let gatewayGlobal = "";
  let ifaceModalAtual = null;

  function textoParaBase64(texto) {
    const bytes = new TextEncoder().encode(texto);
    let bin = "";
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin);
  }

  function exibirFeedback(texto, isErro = false) {
    msgFeedback.textContent = texto;
    msgFeedback.classList.remove("oculto", "texto-erro", "texto-sucesso");
    msgFeedback.classList.add(isErro ? "texto-erro" : "texto-sucesso");
    setTimeout(() => {
      msgFeedback.classList.add("oculto");
    }, 5500);
  }

  function atualizarVisibilidadeMetodo() {
    const manual = selectMetodo.value === "manual";
    camposEstatico.classList.toggle("oculto", !manual);
    inputIP.required = manual;
  }

  function atualizarVisibilidadeVirtual() {
    const isVlan = selectVirtualTipo.value === "vlan";
    grupoVlanID.classList.toggle("oculto", !isVlan);
    inputVlanID.required = isVlan;
    grupoPai.classList.remove("oculto");
  }

  function abrirModalIP(iface) {
    ifaceModalAtual = iface;
    erroModalIP.classList.add("oculto");
    modalIfaceNome.textContent = iface.nome;
    inputIface.value = iface.nome;
    inputCon.value = iface.conexao || "";
    selectMetodo.value = iface.metodo === "manual" ? "manual" : "auto";
    inputIP.value = iface.ip_cidr && iface.ip_cidr !== "Sem IP" ? iface.ip_cidr : "";
    inputGateway.value = (iface.gateway && iface.gateway !== "N/A")
      ? iface.gateway
      : (gatewayGlobal && gatewayGlobal !== "N/A" ? gatewayGlobal : "");
    inputDNS.value = Array.isArray(iface.dns) ? iface.dns.join(",") : "";

    if (iface.tipo === "wifi") {
      secaoWifi.classList.remove("oculto");
      wrapWifiLista.classList.add("oculto");
      listaWifi.replaceChildren();
      elWifiSsidAtual.textContent = iface.wifi_ssid
        ? `${iface.wifi_ssid} (${iface.wifi_sinal || "?"}%)`
        : tr("rede.wifi_desconectada", "Desconectada");
      inputWifiSsid.value = iface.wifi_ssid || "";
      inputWifiSenha.value = "";
    } else {
      secaoWifi.classList.add("oculto");
    }

    atualizarVisibilidadeMetodo();
    modalIP.classList.remove("oculto");
  }

  function fecharModalIP() {
    modalIP.classList.add("oculto");
    ifaceModalAtual = null;
  }

  async function escanearRedesWifi() {
    if (!ifaceModalAtual) return;
    erroModalIP.classList.add("oculto");
    btnScanWifi.disabled = true;
    try {
      const res = await Painel.rodarScript(CARD_ID, "escanear_wifi.sh", {
        INTERFACE: ifaceModalAtual.nome
      });
      if (!res.ok) {
        erroModalIP.textContent = res.erro || tr("rede.erro_scan_wifi", "Falha ao escanear redes Wi-Fi.");
        erroModalIP.classList.remove("oculto");
        return;
      }
      let redes = [];
      try {
        redes = JSON.parse(res.saida || "[]");
      } catch (_) {
        redes = [];
      }

      listaWifi.replaceChildren();
      if (redes.length === 0) {
        erroModalIP.textContent = tr("rede.wifi_vazio", "Nenhuma rede Wi-Fi encontrada no alcance.");
        erroModalIP.classList.remove("oculto");
        wrapWifiLista.classList.add("oculto");
        return;
      }

      for (const r of redes) {
        const clone = tplWifiItem.content.cloneNode(true);
        const btnOp = clone.querySelector(".rede-wifi-opcao");
        clone.querySelector(".wifi-op-ssid").textContent = r.ativo ? `${r.ssid} ${tr("rede.wifi_tag_atual", "(Atual)")}` : r.ssid;
        clone.querySelector(".wifi-op-meta").textContent = `${r.sinal}% · ${r.seguranca || tr("rede.wifi_aberta", "Aberta")}`;
        btnOp.addEventListener("click", () => {
          inputWifiSsid.value = r.ssid;
          inputWifiSenha.focus();
        });
        listaWifi.appendChild(clone);
      }
      wrapWifiLista.classList.remove("oculto");
    } finally {
      btnScanWifi.disabled = false;
    }
  }

  async function conectarWifi() {
    if (!ifaceModalAtual) return;
    erroModalIP.classList.add("oculto");
    const ssid = inputWifiSsid.value.trim();
    const senha = inputWifiSenha.value;

    if (!ssid) {
      erroModalIP.textContent = tr("rede.erro_ssid", "Informe ou selecione o nome da rede Wi-Fi (SSID).");
      erroModalIP.classList.remove("oculto");
      return;
    }

    btnConectarWifi.disabled = true;
    try {
      const res = await Painel.rodarScript(CARD_ID, "conectar_wifi.sh", {
        INTERFACE: ifaceModalAtual.nome,
        SSID_B64: textoParaBase64(ssid),
        SENHA_B64: senha ? textoParaBase64(senha) : ""
      });
      if (!res.ok) {
        erroModalIP.textContent = res.erro || tr("rede.erro_conectar_wifi", "Falha ao conectar na rede Wi-Fi.");
        erroModalIP.classList.remove("oculto");
        return;
      }
      fecharModalIP();
      exibirFeedback(res.saida?.trim() || `${tr('rede.ok_wifi', 'Conectado ao Wi-Fi')} '${ssid}'.`);
      await carregarDados();
    } finally {
      btnConectarWifi.disabled = false;
    }
  }

  function abrirModalVirtual() {
    erroModalVirtual.classList.add("oculto");
    formVirtual.reset();
    selectVirtualPai.replaceChildren();

    const optNenhum = document.createElement("option");
    optNenhum.value = "";
    optNenhum.textContent = tr("rede.opt_selecione_iface", "-- Selecione uma interface --");
    selectVirtualPai.appendChild(optNenhum);

    for (const iface of interfacesAtuais) {
      if (iface.tipo === "ethernet" || iface.tipo === "wifi" || iface.tipo === "bond") {
        const opt = document.createElement("option");
        opt.value = iface.nome;
        opt.textContent = `${iface.nome} (${iface.tipo})`;
        selectVirtualPai.appendChild(opt);
      }
    }

    atualizarVisibilidadeVirtual();
    modalVirtual.classList.remove("oculto");
  }

  function fecharModalVirtual() {
    modalVirtual.classList.add("oculto");
  }

  async function checarRequisitos() {
    const resp = await Painel.verificarDependencias(["nmcli"]);
    const dep = resp?.dependencias?.nmcli;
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

  async function alternarEstadoInterface(iface) {
    if (iface.interface_painel) {
      exibirFeedback(`A interface ${iface.nome} está em uso pelo acesso atual do painel e não pode ser desligada.`, true);
      return;
    }

    const acao = iface.conectado ? "down" : "up";
    const res = await Painel.rodarScript(CARD_ID, "alternar_estado.sh", {
      INTERFACE: iface.nome,
      ACAO: acao
    });

    if (!res.ok) {
      exibirFeedback(res.erro || `Falha ao alterar estado de ${iface.nome}.`, true);
      return;
    }

    exibirFeedback(`Interface ${iface.nome} ${acao === "up" ? "ativada" : "desativada"} com sucesso.`);
    await carregarDados();
  }

  async function carregarDados() {
    const ok = await checarRequisitos();
    if (!ok) return;

    const res = await Painel.rodarScript(CARD_ID, "listar.sh", {
      HOST_ACESSO: window.location.hostname || ""
    });
    if (!res.ok) {
      exibirFeedback(res.erro || "Erro ao listar interfaces de rede.", true);
      return;
    }

    let dados = { hostname: "N/A", gateway_padrao: "N/A", interfaces: [] };
    try {
      dados = JSON.parse(res.saida || "{}");
    } catch (_) {
      exibirFeedback("Resposta inválida ao ler interfaces de rede.", true);
      return;
    }

    elHostname.textContent = dados.hostname || "N/A";
    gatewayGlobal = dados.gateway_padrao || "N/A";
    elGateway.textContent = gatewayGlobal;
    interfacesAtuais = Array.isArray(dados.interfaces) ? dados.interfaces : [];

    tbody.replaceChildren();
    if (interfacesAtuais.length === 0) {
      msgVazio.classList.remove("oculto");
      return;
    }
    msgVazio.classList.add("oculto");

    for (const iface of interfacesAtuais) {
      const clone = tplLinha.content.cloneNode(true);

      const iconeNic = clone.querySelector(".item-icone-nic");
      if (iface.tipo === "wifi") {
        iconeNic.classList.remove("fa-ethernet");
        iconeNic.classList.add("fa-wifi");
      }
      if (iface.conectado) {
        iconeNic.classList.add("ativa");
        iconeNic.title = tr("rede.tip_ativa", "Interface ativa");
      } else {
        iconeNic.title = tr("rede.tip_inativa", "Interface inativa");
      }

      const elIface = clone.querySelector(".item-iface");
      elIface.textContent = iface.nome;
      elIface.title = iface.conexao ? `${tr("rede.tip_conexao", "Conexão:")} ${iface.conexao}` : iface.nome;

      const elTipo = clone.querySelector(".item-tipo");
      let tipoTexto = iface.tipo || "desconhecido";
      if (iface.tipo === "wifi" && iface.wifi_ssid) {
        tipoTexto += ` · ${iface.wifi_ssid} (${iface.wifi_sinal || "?"}%)`;
      }
      if (iface.interface_painel) {
        tipoTexto += ` · ${tr("rede.sufixo_painel", "painel")}`;
      }
      elTipo.textContent = tipoTexto;
      elTipo.title = tipoTexto;

      const elIP = clone.querySelector(".item-ip");
      elIP.textContent = iface.ip_cidr && iface.ip_cidr !== "Sem IP" ? iface.ip_cidr : tr("rede.sem_ip", "Sem IP");
      elIP.title = elIP.textContent;

      const elSubinfo = clone.querySelector(".item-subinfo");
      const gwTexto = iface.gateway && iface.gateway !== "N/A" ? `GW ${iface.gateway}` : (iface.metodo === "manual" ? tr("rede.ip_estatico", "IP Estático") : "DHCP");
      elSubinfo.textContent = gwTexto;
      elSubinfo.title = gwTexto;

      const btnConfig = clone.querySelector(".item-btn-config");
      btnConfig.title = tr("rede.tip_config", "Configurar IP / Gateway / DNS / Wi-Fi");
      btnConfig.addEventListener("click", () => abrirModalIP(iface));

      const btnToggle = clone.querySelector(".item-btn-toggle");
      if (iface.interface_painel) {
        btnToggle.disabled = true;
        btnToggle.classList.add("ligado");
        btnToggle.title = tr("rede.tip_protegida", "Protegida: interface em uso pelo acesso atual do painel");
      } else {
        btnToggle.classList.add(iface.conectado ? "ligado" : "desligado");
        btnToggle.title = iface.conectado ? tr("rede.tip_desativar", "Desativar interface") : tr("rede.tip_ativar", "Ativar interface");
        btnToggle.addEventListener("click", () => alternarEstadoInterface(iface));
      }

      tbody.appendChild(clone);
    }
  }

  formIP.addEventListener("submit", async (e) => {
    e.preventDefault();
    erroModalIP.classList.add("oculto");

    const params = {
      INTERFACE: inputIface.value.trim(),
      CONEXAO: inputCon.value.trim(),
      METODO: selectMetodo.value,
      IP_CIDR: inputIP.value.trim(),
      GATEWAY: inputGateway.value.trim(),
      DNS: inputDNS.value.trim()
    };

    const res = await Painel.rodarScript(CARD_ID, "configurar_ip.sh", params);
    if (!res.ok) {
      erroModalIP.textContent = res.erro || tr("rede.erro_ip", "Erro ao aplicar configuração de IP.");
      erroModalIP.classList.remove("oculto");
      return;
    }

    fecharModalIP();
    exibirFeedback(`${tr("rede.ok_ip", "Configuração aplicada em")} ${params.INTERFACE}.`);
    await carregarDados();
  });

  formVirtual.addEventListener("submit", async (e) => {
    e.preventDefault();
    erroModalVirtual.classList.add("oculto");

    const params = {
      TIPO: selectVirtualTipo.value,
      NOME: inputVirtualNome.value.trim(),
      PAI: selectVirtualPai.value.trim(),
      VLAN_ID: inputVlanID.value.trim()
    };

    const res = await Painel.rodarScript(CARD_ID, "criar_virtual.sh", params);
    if (!res.ok) {
      erroModalVirtual.textContent = res.erro || tr("rede.erro_virt", "Erro ao criar interface virtual.");
      erroModalVirtual.classList.remove("oculto");
      return;
    }

    fecharModalVirtual();
    exibirFeedback(`${tr("rede.ok_virt_1", "Interface")} ${params.NOME} ${tr("rede.ok_virt_2", "criada com sucesso.")}`);
    await carregarDados();
  });

  selectMetodo.addEventListener("change", atualizarVisibilidadeMetodo);
  selectVirtualTipo.addEventListener("change", atualizarVisibilidadeVirtual);

  btnInstalarDep.addEventListener("click", () => {
    if (comandoInstalacao) Painel.abrirTerminalComComando(comandoInstalacao);
  });

  btnAtualizar.addEventListener("click", carregarDados);
  btnNovaVirtual.addEventListener("click", abrirModalVirtual);
  btnScanWifi.addEventListener("click", escanearRedesWifi);
  btnConectarWifi.addEventListener("click", conectarWifi);

  botoesFecharIP.forEach((btn) => btn.addEventListener("click", fecharModalIP));
  botoesFecharVirtual.forEach((btn) => btn.addEventListener("click", fecharModalVirtual));

  await carregarDados();
}
