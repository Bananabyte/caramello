export async function iniciarCard(elementoCard, Painel) {
  const CARD_ID = "virtualbox";
  const tr = (k, fb) => window.Painel?.t?.(k, fb) || fb;

  const bannerDep = elementoCard.querySelector(".vb-banner-dep");
  const msgDep = elementoCard.querySelector(".vb-msg-dep");
  const btnInstalarDep = elementoCard.querySelector(".vb-btn-instalar-dep");
  const conteudo = elementoCard.querySelector(".vb-conteudo");

  const badgeAtivas = elementoCard.querySelector(".vb-cont-ativas");
  const badgeParadas = elementoCard.querySelector(".vb-cont-paradas");
  const infoUsuario = elementoCard.querySelector(".vb-usuario-info");
  const tbody = elementoCard.querySelector(".vb-lista");
  const msgVazio = elementoCard.querySelector(".vb-vazio");
  const tplLinha = elementoCard.querySelector(".tpl-vb-linha");

  const selectUsuario = elementoCard.querySelector(".vb-select-usuario");
  const btnAtualizar = elementoCard.querySelector(".vb-btn-atualizar");
  const btnNovaVM = elementoCard.querySelector(".vb-btn-nova-vm");

  // Modal Criar VM
  const modalCriar = elementoCard.querySelector(".vb-modal-criar");
  const formCriar = elementoCard.querySelector(".vb-form-criar");
  const inputCriarNome = elementoCard.querySelector(".vb-criar-nome");
  const selectCriarOS = elementoCard.querySelector(".vb-criar-ostype");
  const inputCriarCPUs = elementoCard.querySelector(".vb-criar-cpus");
  const inputCriarRAM = elementoCard.querySelector(".vb-criar-ram");
  const inputCriarDisco = elementoCard.querySelector(".vb-criar-disco");
  const selectCriarRede = elementoCard.querySelector(".vb-criar-rede");
  const selectCriarIface = elementoCard.querySelector(".vb-criar-iface");
  const inputCriarISO = elementoCard.querySelector(".vb-criar-iso");
  const inputCriarVRDE = elementoCard.querySelector(".vb-criar-vrde");
  const erroCriar = elementoCard.querySelector(".vb-criar-erro");
  const btnSubmitCriar = elementoCard.querySelector(".vb-btn-submit-criar");

  // Modal Configurar VM
  const modalConfig = elementoCard.querySelector(".vb-modal-config");
  const tituloConfig = elementoCard.querySelector(".vb-cfg-titulo");
  const avisoLigada = elementoCard.querySelector(".vb-aviso-ligada");
  const formCfg = elementoCard.querySelector(".vb-form-cfg");
  const inputCfgCPUs = elementoCard.querySelector(".vb-cfg-cpus");
  const inputCfgRAM = elementoCard.querySelector(".vb-cfg-ram");
  const inputCfgVRDE = elementoCard.querySelector(".vb-cfg-vrde");
  const selectCfgRede = elementoCard.querySelector(".vb-cfg-rede");
  const selectCfgIface = elementoCard.querySelector(".vb-cfg-iface");
  const inputCfgISO = elementoCard.querySelector(".vb-cfg-iso");
  const feedbackCfg = elementoCard.querySelector(".vb-cfg-feedback");

  const formSnap = elementoCard.querySelector(".vb-form-snap");
  const inputSnapNome = elementoCard.querySelector(".vb-snap-nome");
  const listaSnaps = elementoCard.querySelector(".vb-lista-snaps");
  const listaUSB = elementoCard.querySelector(".vb-lista-usb");

  let usuarioAtual = "";
  let interfacesHost = [];
  let vmSelecionada = null;

  function codificarB64(texto) {
    const bytes = new TextEncoder().encode(texto || "");
    let bin = "";
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin);
  }

  function preencherSelectInterfaces(selectEl, selecionada = "") {
    selectEl.replaceChildren();
    if (interfacesHost.length === 0) {
      const opt = document.createElement("option");
      opt.value = "eth0";
      opt.textContent = tr("vb.iface_padrao", "eth0 (padrão)");
      selectEl.appendChild(opt);
      return;
    }
    for (const iface of interfacesHost) {
      const opt = document.createElement("option");
      opt.value = iface;
      opt.textContent = iface;
      selectEl.appendChild(opt);
    }
    if (selecionada && interfacesHost.includes(selecionada)) {
      selectEl.value = selecionada;
    }
  }

  async function carregarDados() {
    const res = await Painel.rodarScript(CARD_ID, "listar.sh", {
      VBOX_USER: usuarioAtual
    });

    if (!res.ok) {
      msgDep.textContent = res.erro || tr("vb.erro_listar", "Falha ao consultar VirtualBox.");
      bannerDep.classList.remove("oculto");
      conteudo.classList.add("oculto");
      return;
    }

    let dados = {};
    try {
      dados = JSON.parse(res.saida || "{}");
    } catch (_) {
      dados = { instalado: false };
    }

    if (!dados.instalado) {
      msgDep.textContent = tr("vb.sem_vbox", "VirtualBox (VBoxManage) não está instalado neste servidor.");
      bannerDep.classList.remove("oculto");
      conteudo.classList.add("oculto");
      return;
    }

    bannerDep.classList.add("oculto");
    conteudo.classList.remove("oculto");

    usuarioAtual = dados.usuario_ativo || "";
    interfacesHost = Array.isArray(dados.interfaces_host) ? dados.interfaces_host : [];
    infoUsuario.textContent = usuarioAtual ? `${tr("vb.usuario_prefixo", "Usuário:")} ${usuarioAtual}` : "";

    const usuarios = Array.isArray(dados.usuarios_disponiveis) ? dados.usuarios_disponiveis : [];
    if (usuarios.length > 1) {
      selectUsuario.replaceChildren();
      for (const u of usuarios) {
        const opt = document.createElement("option");
        opt.value = u;
        opt.textContent = u;
        selectUsuario.appendChild(opt);
      }
      selectUsuario.value = usuarioAtual;
      selectUsuario.classList.remove("oculto");
    } else {
      selectUsuario.classList.add("oculto");
    }

    const vms = Array.isArray(dados.vms) ? dados.vms : [];
    let ativas = 0;
    let paradas = 0;
    tbody.replaceChildren();

    if (vms.length === 0) {
      msgVazio.classList.remove("oculto");
      badgeAtivas.textContent = `0 ${tr("vb.ativa_p", "ativas")}`;
      badgeParadas.textContent = `0 ${tr("vb.desligada_p", "desligadas")}`;
      return;
    }
    msgVazio.classList.add("oculto");

    for (const vm of vms) {
      if (vm.estado === "running") ativas++;
      else paradas++;

      const clone = tplLinha.content.cloneNode(true);
      const icone = clone.querySelector(".vb-icone-status");
      if (vm.estado === "running") {
        icone.classList.add("ativa");
        icone.title = tr("vb.status_ativa", "Em execução");
      } else if (vm.estado === "paused" || vm.estado === "saved") {
        icone.classList.add("pausada");
        icone.title = vm.estado === "paused" ? tr("vb.status_pausada", "Pausada") : tr("vb.status_salva", "Estado salvo");
      } else {
        icone.title = tr("vb.status_desligada", "Desligada");
      }

      clone.querySelector(".vb-vm-nome").textContent = vm.nome;
      clone.querySelector(".vb-vm-os").textContent = vm.ostype || tr("vb.os_outro", "Linux / Outro");
      clone.querySelector(".vb-cel-hw").textContent = `${vm.cpus} vCPU · ${vm.ram_mb} MB`;

      const redeTexto = vm.vrde_porta > 0 ? `${vm.rede_modo} (:${vm.vrde_porta})` : vm.rede_modo;
      clone.querySelector(".vb-cel-rede").textContent = redeTexto;

      const btnStart = clone.querySelector(".vb-btn-start");
        btnStart.title = tr("vb.tip_start", "Iniciar (Headless)");
      const btnAcpi = clone.querySelector(".vb-btn-acpi");
        btnAcpi.title = tr("vb.tip_acpi", "Desligar Suave (ACPI)");
      const btnReset = clone.querySelector(".vb-btn-reset");
        btnReset.title = tr("vb.tip_reset", "Reiniciar");
      const btnPoweroff = clone.querySelector(".vb-btn-poweroff");
        btnPoweroff.title = tr("vb.tip_poweroff", "Forçar Desligamento");
      const btnCfg = clone.querySelector(".vb-btn-cfg");
        btnCfg.title = tr("vb.tip_cfg", "Configurar VM");

      if (vm.estado === "running") {
        btnStart.classList.add("oculto");
      } else {
        btnAcpi.classList.add("oculto");
        btnReset.classList.add("oculto");
        btnPoweroff.classList.add("oculto");
      }

      btnStart.addEventListener("click", () => controlarEnergia(vm.uuid, "start"));
      btnAcpi.addEventListener("click", () => controlarEnergia(vm.uuid, "acpipowerbutton"));
      btnReset.addEventListener("click", () => controlarEnergia(vm.uuid, "reset"));
      btnPoweroff.addEventListener("click", () => {
        if (confirm(`${tr("vb.confirm_poweroff", "Forçar desligamento imediato da VM")} "${vm.nome}"?`)) {
          controlarEnergia(vm.uuid, "poweroff");
        }
      });
      btnCfg.addEventListener("click", () => abrirModalConfig(vm));

      tbody.appendChild(clone);
    }

    badgeAtivas.textContent = `${ativas} ${ativas === 1 ? "ativa" : "ativas"}`;
    badgeParadas.textContent = `${paradas} ${paradas === 1 ? "desligada" : "desligadas"}`;
  }

  async function controlarEnergia(uuid, acao) {
    const res = await Painel.rodarScript(CARD_ID, "energia.sh", {
      VBOX_USER: usuarioAtual,
      VM_ID: uuid,
      ACAO: acao
    });
    if (!res.ok) {
      alert(res.erro || tr("vb.erro_energia", "Falha ao controlar energia da VM."));
    }
    await carregarDados();
  }

  function abrirModalCriar() {
    erroCriar.classList.add("oculto");
    formCriar.reset();
    inputCriarCPUs.value = "2";
    inputCriarRAM.value = "2048";
    inputCriarDisco.value = "25";
    inputCriarVRDE.value = "3389";
    preencherSelectInterfaces(selectCriarIface);
    modalCriar.classList.remove("oculto");
  }

  function fecharModalCriar() {
    modalCriar.classList.add("oculto");
  }

  function abrirModalConfig(vm) {
    vmSelecionada = vm;
    tituloConfig.textContent = `${tr("vb.modal_cfg_prefixo", "Configurar:")} ${vm.nome}`;
    avisoLigada.classList.toggle("oculto", vm.estado !== "running");
    feedbackCfg.classList.add("oculto");

    inputCfgCPUs.value = vm.cpus || 2;
    inputCfgRAM.value = vm.ram_mb || 2048;
    inputCfgVRDE.value = vm.vrde_porta || 0;
    selectCfgRede.value = vm.rede_modo || "bridged";
    preencherSelectInterfaces(selectCfgIface, vm.rede_iface || "");
    inputCfgISO.value = vm.iso_atual || "";

    modalConfig.querySelectorAll(".vb-tab").forEach((t, i) => t.classList.toggle("active", i === 0));
    modalConfig.querySelectorAll(".vb-painel").forEach((p, i) => p.classList.toggle("oculto", i !== 0));
    modalConfig.classList.remove("oculto");
  }

  function fecharModalConfig() {
    modalConfig.classList.add("oculto");
    vmSelecionada = null;
  }

  async function carregarSnapshots() {
    if (!vmSelecionada) return;
    listaSnaps.textContent = tr("vb.snaps_carregando", "Carregando snapshots...");
    const res = await Painel.rodarScript(CARD_ID, "snapshot.sh", {
      VBOX_USER: usuarioAtual,
      VM_ID: vmSelecionada.uuid,
      ACAO: "listar"
    });
    listaSnaps.replaceChildren();
    let snaps = [];
    try {
      snaps = JSON.parse(res.saida || "[]");
    } catch (_) {
      snaps = [];
    }

    if (snaps.length === 0) {
      const p = document.createElement("p");
      p.className = "texto-muted";
      p.textContent = tr("vb.snaps_vazio", "Nenhum snapshot salvo para esta VM.");
      listaSnaps.appendChild(p);
      return;
    }

    for (const s of snaps) {
      const row = document.createElement("div");
      row.className = "vb-item-lista";
      const nome = document.createElement("strong");
      nome.textContent = s.nome;

      const acoes = document.createElement("div");
      acoes.className = "vb-item-acoes";

      const btnRest = document.createElement("button");
      btnRest.type = "button";
      btnRest.className = "btn btn-sm";
      btnRest.textContent = tr("vb.btn_restaurar", "Restaurar");
      btnRest.addEventListener("click", async () => {
        if (!confirm(`${tr("vb.confirm_restaurar_1", "Restaurar o snapshot")} "${s.nome}"? ${tr("vb.confirm_restaurar_2", "A VM precisa estar desligada.")}`)) return;
        const r = await Painel.rodarScript(CARD_ID, "snapshot.sh", {
          VBOX_USER: usuarioAtual,
          VM_ID: vmSelecionada.uuid,
          ACAO: "restaurar",
          SNAP_ID: s.uuid
        });
        if (!r.ok) alert(r.erro || tr("vb.erro_restaurar", "Erro ao restaurar snapshot."));
        else alert(tr("vb.restaurar_ok", "Snapshot restaurado com sucesso."));
      });

      const btnDel = document.createElement("button");
      btnDel.type = "button";
      btnDel.className = "btn btn-sm btn-danger";
      btnDel.textContent = tr("vb.btn_excluir", "Excluir");
      btnDel.addEventListener("click", async () => {
        if (!confirm(`${tr("vb.confirm_del_snap", "Excluir snapshot")} "${s.nome}"?`)) return;
        await Painel.rodarScript(CARD_ID, "snapshot.sh", {
          VBOX_USER: usuarioAtual,
          VM_ID: vmSelecionada.uuid,
          ACAO: "excluir",
          SNAP_ID: s.uuid
        });
        await carregarSnapshots();
      });

      acoes.append(btnRest, btnDel);
      row.append(nome, acoes);
      listaSnaps.appendChild(row);
    }
  }

  async function carregarUSB() {
    if (!vmSelecionada) return;
    listaUSB.textContent = tr("vb.usb_carregando", "Listando dispositivos USB...");
    const res = await Painel.rodarScript(CARD_ID, "usb.sh", {
      VBOX_USER: usuarioAtual,
      VM_ID: vmSelecionada.uuid,
      ACAO: "listar"
    });
    listaUSB.replaceChildren();
    let devs = [];
    try {
      devs = JSON.parse(res.saida || "[]");
    } catch (_) {
      devs = [];
    }

    if (devs.length === 0) {
      const p = document.createElement("p");
      p.className = "texto-muted";
      p.textContent = tr("vb.usb_vazio", "Nenhum dispositivo USB físico detectado no servidor.");
      listaUSB.appendChild(p);
      return;
    }

    for (const d of devs) {
      const row = document.createElement("div");
      row.className = "vb-item-lista";
      const info = document.createElement("div");
      const titulo = document.createElement("div");
      titulo.textContent = d.produto || tr("vb.usb_disp", "Dispositivo USB");
      const sub = document.createElement("div");
      sub.className = "texto-muted";
      sub.textContent = `Status: ${d.estado}`;
      info.append(titulo, sub);

      const acoes = document.createElement("div");
      acoes.className = "vb-item-acoes";

      const btnAnexar = document.createElement("button");
      btnAnexar.type = "button";
      btnAnexar.className = "btn btn-sm btn-primary";
      btnAnexar.textContent = tr("vb.btn_anexar", "Anexar");
      btnAnexar.addEventListener("click", async () => {
        const r = await Painel.rodarScript(CARD_ID, "usb.sh", {
          VBOX_USER: usuarioAtual,
          VM_ID: vmSelecionada.uuid,
          ACAO: "anexar",
          USB_UUID: d.uuid
        });
        if (!r.ok) alert(r.erro || tr("vb.erro_anexar_usb", "Erro ao anexar USB."));
        await carregarUSB();
      });

      const btnSoltar = document.createElement("button");
      btnSoltar.type = "button";
      btnSoltar.className = "btn btn-sm";
      btnSoltar.textContent = tr("vb.btn_desanexar", "Desanexar");
      btnSoltar.addEventListener("click", async () => {
        await Painel.rodarScript(CARD_ID, "usb.sh", {
          VBOX_USER: usuarioAtual,
          VM_ID: vmSelecionada.uuid,
          ACAO: "desanexar",
          USB_UUID: d.uuid
        });
        await carregarUSB();
      });

      acoes.append(btnAnexar, btnSoltar);
      row.append(info, acoes);
      listaUSB.appendChild(row);
    }
  }

  // Eventos
  btnInstalarDep.addEventListener("click", () => {
    const cmd = 'DEBIAN_FRONTEND=noninteractive apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y curl gpg lsb-release && CODENAME=$(lsb_release -cs) && curl -fsSL https://www.virtualbox.org/download/oracle_vbox_2016.asc | gpg --dearmor --yes -o /usr/share/keyrings/oracle-virtualbox-2016.gpg && echo "deb [arch=amd64 signed-by=/usr/share/keyrings/oracle-virtualbox-2016.gpg] https://download.virtualbox.org/virtualbox/debian $CODENAME contrib" > /etc/apt/sources.list.d/virtualbox.list && DEBIAN_FRONTEND=noninteractive apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y virtualbox-7.1';
    Painel.abrirTerminalComComando(cmd);
  });

  btnAtualizar.addEventListener("click", carregarDados);
  selectUsuario.addEventListener("change", () => {
    usuarioAtual = selectUsuario.value;
    carregarDados();
  });

  btnNovaVM.addEventListener("click", abrirModalCriar);
  elementoCard.querySelectorAll(".vb-fechar-criar").forEach((b) => b.addEventListener("click", fecharModalCriar));
  elementoCard.querySelectorAll(".vb-fechar-config").forEach((b) => b.addEventListener("click", fecharModalConfig));

  formCriar.addEventListener("submit", async (e) => {
    e.preventDefault();
    erroCriar.classList.add("oculto");
    btnSubmitCriar.disabled = true;

    try {
      const res = await Painel.rodarScript(CARD_ID, "criar.sh", {
        VBOX_USER: usuarioAtual,
        NOME_B64: codificarB64(inputCriarNome.value.trim()),
        OSTYPE: selectCriarOS.value,
        CPUS: inputCriarCPUs.value,
        RAM_MB: inputCriarRAM.value,
        DISCO_GB: inputCriarDisco.value,
        REDE_MODO: selectCriarRede.value,
        REDE_IFACE: selectCriarIface.value,
        ISO_B64: codificarB64(inputCriarISO.value.trim()),
        VRDE_PORTA: inputCriarVRDE.value
      });

      if (!res.ok) {
        erroCriar.textContent = res.erro || tr("vb.erro_criar_vm", "Falha ao criar VM.");
        erroCriar.classList.remove("oculto");
        return;
      }

      fecharModalCriar();
      await carregarDados();
    } finally {
      btnSubmitCriar.disabled = false;
    }
  });

  formCfg.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!vmSelecionada) return;
    feedbackCfg.classList.add("oculto");

    const res = await Painel.rodarScript(CARD_ID, "configurar.sh", {
      VBOX_USER: usuarioAtual,
      VM_ID: vmSelecionada.uuid,
      CPUS: inputCfgCPUs.value,
      RAM_MB: inputCfgRAM.value,
      REDE_MODO: selectCfgRede.value,
      REDE_IFACE: selectCfgIface.value,
      VRDE_PORTA: inputCfgVRDE.value,
      ISO_B64: codificarB64(inputCfgISO.value.trim())
    });

    feedbackCfg.classList.remove("oculto", "texto-erro", "texto-sucesso");
    if (!res.ok) {
      feedbackCfg.classList.add("texto-erro");
      feedbackCfg.textContent = res.erro || tr("vb.erro_cfg", "Erro ao aplicar configurações.");
      return;
    }

    feedbackCfg.classList.add("texto-sucesso");
    feedbackCfg.textContent = tr("vb.cfg_ok", "Configurações aplicadas com sucesso!");
    await carregarDados();
  });

  modalConfig.querySelectorAll(".vb-tab").forEach((tab) => {
    tab.addEventListener("click", async () => {
      const alvo = tab.getAttribute("data-vb-tab");
      modalConfig.querySelectorAll(".vb-tab").forEach((t) => t.classList.remove("active"));
      modalConfig.querySelectorAll(".vb-painel").forEach((p) => p.classList.add("oculto"));
      tab.classList.add("active");
      modalConfig.querySelector(`.vb-painel[data-vb-painel="${alvo}"]`)?.classList.remove("oculto");

      if (alvo === "snapshots") await carregarSnapshots();
      if (alvo === "usb") await carregarUSB();
    });
  });

  formSnap.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!vmSelecionada) return;
    const nome = inputSnapNome.value.trim();
    if (!nome) return;

    const res = await Painel.rodarScript(CARD_ID, "snapshot.sh", {
      VBOX_USER: usuarioAtual,
      VM_ID: vmSelecionada.uuid,
      ACAO: "criar",
      SNAP_B64: codificarB64(nome)
    });
    if (!res.ok) {
      alert(res.erro || tr("vb.erro_criar_snap", "Erro ao criar snapshot."));
      return;
    }
    inputSnapNome.value = "";
    await carregarSnapshots();
  });

  await carregarDados();
}
