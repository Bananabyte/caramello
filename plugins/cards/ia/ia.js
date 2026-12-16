export async function iniciarCard(elementoCard, Painel) {
  const CARD_ID = "ia";
  const tr = (k, fb) => window.Painel?.t?.(k, fb) || fb;

  const badgeGpu = elementoCard.querySelector(".ia-badge-gpu");
  const badgeRede = elementoCard.querySelector(".ia-badge-rede");

  // Ollama controls
  const dotOllama = elementoCard.querySelector(".ia-dot-ollama");
  const verOllama = elementoCard.querySelector(".ia-ollama-ver");
  const statusOllama = elementoCard.querySelector(".ia-ollama-status");
  const btnInstalarOllama = elementoCard.querySelector(".ia-btn-instalar-ollama");
  const btnStartOllama = elementoCard.querySelector(".ia-btn-start-ollama");
  const btnRestartOllama = elementoCard.querySelector(".ia-btn-restart-ollama");
  const btnStopOllama = elementoCard.querySelector(".ia-btn-stop-ollama");
  const btnRedeOllama = elementoCard.querySelector(".ia-btn-rede-ollama");
  const btnDesinstalarOllama = elementoCard.querySelector(".ia-btn-desinstalar-ollama");

  // Llama.cpp controls
  const dotLlama = elementoCard.querySelector(".ia-dot-llama");
  const verLlama = elementoCard.querySelector(".ia-llama-ver");
  const statusLlama = elementoCard.querySelector(".ia-llama-status");
  const btnInstalarLlama = elementoCard.querySelector(".ia-btn-instalar-llama");
  const btnDesinstalarLlama = elementoCard.querySelector(".ia-btn-desinstalar-llama");

  // Modelos
  const tbodyModelos = elementoCard.querySelector(".ia-lista-modelos");
  const vazioModelos = elementoCard.querySelector(".ia-vazio-modelos");
  const tplModelo = elementoCard.querySelector(".tpl-ia-modelo");

  // Rodapé e Header
  const btnAtualizar = elementoCard.querySelector(".ia-btn-atualizar");
  const btnAbrirRedeRodape = elementoCard.querySelector(".ia-btn-abrir-rede");
  const btnBaixarModelo = elementoCard.querySelector(".ia-btn-baixar-modelo");

  // Modal Baixar Modelo
  const modalModelo = elementoCard.querySelector(".ia-modal-modelo");
  const inpModelo = elementoCard.querySelector(".ia-inp-modelo");
  const btnConfirmarPull = elementoCard.querySelector(".ia-btn-confirmar-pull");
  const btnFecharModelo = elementoCard.querySelector(".ia-btn-fechar-modelo");
  const btnFecharModeloRodape = elementoCard.querySelector(".ia-btn-fechar-modelo-rodape");

  // Modal Rede
  const modalRede = elementoCard.querySelector(".ia-modal-rede");
  const selHost = elementoCard.querySelector(".ia-sel-host");
  const inpPorta = elementoCard.querySelector(".ia-inp-porta");
  const redeErro = elementoCard.querySelector(".ia-rede-erro");
  const btnSalvarRede = elementoCard.querySelector(".ia-btn-salvar-rede");
  const btnFecharRede = elementoCard.querySelector(".ia-btn-fechar-rede");
  const btnFecharRedeRodape = elementoCard.querySelector(".ia-btn-fechar-rede-rodape");

  let gpuDetectada = false;
  let ollamaInstalado = false;
  let hostAtual = "127.0.0.1";
  let portaAtual = "11434";

  async function carregarDados() {
    const res = await Painel.rodarScript(CARD_ID, "listar.sh");
    if (!res.ok) return;

    let dados = {};
    try {
      dados = JSON.parse(res.saida || "{}");
    } catch (_) {
      dados = {};
    }

    gpuDetectada = Boolean(dados.gpu?.disponivel);
    badgeGpu.classList.remove("badge-success", "badge-muted");
    if (gpuDetectada) {
      badgeGpu.textContent = `GPU: ${dados.gpu.nome} (${dados.gpu.vram})`;
      badgeGpu.classList.add("badge-success");
    } else {
      badgeGpu.textContent = tr("ia.gpu_cpu", "Modo: CPU (sem GPU NVIDIA)");
      badgeGpu.classList.add("badge-muted");
    }

    // Ollama
    const ol = dados.ollama || {};
    ollamaInstalado = Boolean(ol.instalado);
    hostAtual = ol.host || "127.0.0.1";
    portaAtual = ol.porta || "11434";

    badgeRede.classList.remove("badge-success", "badge-muted");
    if (!ollamaInstalado) {
      badgeRede.textContent = tr("ia.rede_nao_inst", "Rede: Ollama não instalado");
      badgeRede.classList.add("badge-muted");
    } else if (hostAtual === "0.0.0.0") {
      badgeRede.textContent = `${tr("ia.rede_aberta", "Rede Aberta")} (0.0.0.0:${portaAtual})`;
      badgeRede.classList.add("badge-success");
    } else {
      badgeRede.textContent = `${tr("ia.rede_local", "Apenas Local")} (${hostAtual}:${portaAtual})`;
      badgeRede.classList.add("badge-muted");
    }

    dotOllama.classList.remove("ativo", "parado");
    [btnInstalarOllama, btnStartOllama, btnRestartOllama, btnStopOllama, btnRedeOllama, btnDesinstalarOllama].forEach(b => b.classList.add("oculto"));

    if (!ol.instalado) {
      verOllama.textContent = "";
      statusOllama.textContent = tr("ia.nao_instalado", "Não instalado");
      btnInstalarOllama.classList.remove("oculto");
      btnBaixarModelo.disabled = true;
      btnAbrirRedeRodape.disabled = true;
    } else {
      verOllama.textContent = ol.versao ? `(${ol.versao})` : "";
      btnDesinstalarOllama.classList.remove("oculto");
      btnRedeOllama.classList.remove("oculto");
      btnBaixarModelo.disabled = false;
      btnAbrirRedeRodape.disabled = false;
      if (ol.ativo) {
        dotOllama.classList.add("ativo");
        statusOllama.textContent = `${tr("ia.srv_ativo_em", "Serviço ativo em")} ${hostAtual}:${portaAtual}`;
        btnRestartOllama.classList.remove("oculto");
        btnStopOllama.classList.remove("oculto");
      } else {
        dotOllama.classList.add("parado");
        statusOllama.textContent = tr("ia.srv_parado", "Serviço parado");
        btnStartOllama.classList.remove("oculto");
      }
    }

    // Llama.cpp
    const ll = dados.llamacpp || {};
    dotLlama.classList.remove("ativo", "parado");
    btnInstalarLlama.classList.add("oculto");
    btnDesinstalarLlama.classList.add("oculto");

    if (!ll.instalado) {
      verLlama.textContent = "";
      statusLlama.textContent = tr("ia.nao_instalado", "Não instalado");
      btnInstalarLlama.classList.remove("oculto");
    } else {
      dotLlama.classList.add("ativo");
      verLlama.textContent = ll.versao ? `(${ll.versao})` : "";
      statusLlama.textContent = `${tr("ia.bin_pronto", "Binário pronto")} (${ll.caminho || "/usr/local/bin/llama-cli"})`;
      btnDesinstalarLlama.classList.remove("oculto");
    }

    // Modelos Ollama
    const modelos = Array.isArray(dados.modelos) ? dados.modelos : [];
    tbodyModelos.replaceChildren();
    if (modelos.length === 0) {
      vazioModelos.classList.remove("oculto");
    } else {
      vazioModelos.classList.add("oculto");
      for (const m of modelos) {
        const clone = tplModelo.content.cloneNode(true);
        const celNome = clone.querySelector(".ia-cel-modelo");
        celNome.textContent = m.nome;
        celNome.title = m.nome;

        clone.querySelector(".ia-cel-tamanho").textContent = m.tamanho || "—";
        clone.querySelector(".ia-cel-data").textContent = m.modificado || "—";

        const btnChat = clone.querySelector(".ia-btn-chat");
        btnChat.title = tr("ia.tip_chat", "Testar chat no Terminal Web");
        btnChat.addEventListener("click", () => {
          Painel.abrirTerminalComComando(`ollama run ${m.nome}`);
        });

        const btnRmMod = clone.querySelector(".ia-btn-rm-modelo");
        btnRmMod.title = tr("ia.tip_rm_modelo", "Remover modelo");
        btnRmMod.addEventListener("click", async () => {
          if (confirm(`${tr("ia.confirm_rm_modelo", "Remover permanentemente o modelo")} "${m.nome}"?`)) {
            await Painel.rodarScript(CARD_ID, "remover_modelo.sh", { MODELO: m.nome });
            await carregarDados();
          }
        });

        tbodyModelos.appendChild(clone);
      }
    }
  }

  function abrirModalRede() {
    if (!ollamaInstalado) return;
    redeErro.classList.add("oculto");
    selHost.value = hostAtual === "0.0.0.0" ? "0.0.0.0" : "127.0.0.1";
    inpPorta.value = portaAtual || "11434";
    modalRede.classList.remove("oculto");
  }

  btnInstalarOllama.addEventListener("click", () => {
    Painel.abrirTerminalComComando("curl -fsSL https://ollama.com/install.sh | sh");
  });

  btnDesinstalarOllama.addEventListener("click", () => {
    if (confirm(tr("ia.confirm_desinst_ollama", "Desinstalar completamente o Ollama e remover todos os modelos baixados?"))) {
      Painel.abrirTerminalComComando(
        "systemctl stop ollama || true; systemctl disable ollama || true; rm -f /etc/systemd/system/ollama.service /usr/local/bin/ollama /usr/bin/ollama; rm -rf /usr/share/ollama /etc/systemd/system/ollama.service.d; systemctl daemon-reload"
      );
    }
  });

  btnStartOllama.addEventListener("click", async () => {
    await Painel.rodarScript(CARD_ID, "servico.sh", { ACAO: "start" });
    await carregarDados();
  });

  btnRestartOllama.addEventListener("click", async () => {
    await Painel.rodarScript(CARD_ID, "servico.sh", { ACAO: "restart" });
    await carregarDados();
  });

  btnStopOllama.addEventListener("click", async () => {
    await Painel.rodarScript(CARD_ID, "servico.sh", { ACAO: "stop" });
    await carregarDados();
  });

  btnInstalarLlama.addEventListener("click", () => {
    const flagCuda = gpuDetectada ? "-DGGML_CUDA=ON" : "-DGGML_CUDA=OFF";
    const cmd = `DEBIAN_FRONTEND=noninteractive apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y git cmake build-essential libcurl4-openssl-dev && rm -rf /opt/llama.cpp && git clone --depth 1 https://github.com/ggml-org/llama.cpp /opt/llama.cpp && cmake -S /opt/llama.cpp -B /opt/llama.cpp/build ${flagCuda} && cmake --build /opt/llama.cpp/build --config Release -j$(nproc) && cp /opt/llama.cpp/build/bin/llama-* /usr/local/bin/`;
    Painel.abrirTerminalComComando(cmd);
  });

  btnDesinstalarLlama.addEventListener("click", () => {
    if (confirm(tr("ia.confirm_desinst_llama", "Remover o Llama.cpp (/opt/llama.cpp e binários em /usr/local/bin)?"))) {
      Painel.abrirTerminalComComando("rm -rf /opt/llama.cpp /usr/local/bin/llama-*");
    }
  });

  btnRedeOllama.addEventListener("click", abrirModalRede);
  btnAbrirRedeRodape.addEventListener("click", abrirModalRede);
  btnFecharRede.addEventListener("click", () => modalRede.classList.add("oculto"));
  btnFecharRedeRodape.addEventListener("click", () => modalRede.classList.add("oculto"));

  btnSalvarRede.addEventListener("click", async () => {
    const host = selHost.value.trim();
    const porta = String(parseInt(inpPorta.value, 10) || 11434);
    btnSalvarRede.disabled = true;
    const res = await Painel.rodarScript(CARD_ID, "config_rede.sh", {
      HOST: host,
      PORTA: porta
    });
    btnSalvarRede.disabled = false;
    if (!res.ok) {
      redeErro.textContent = res.erro || tr("ia.erro_rede", "Falha ao aplicar configuração de rede.");
      redeErro.classList.remove("oculto");
      return;
    }
    modalRede.classList.add("oculto");
    await carregarDados();
  });

  btnBaixarModelo.addEventListener("click", () => {
    inpModelo.value = "";
    modalModelo.classList.remove("oculto");
  });

  elementoCard.querySelectorAll(".ia-preset-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      inpModelo.value = btn.getAttribute("data-modelo") || "";
    });
  });

  btnConfirmarPull.addEventListener("click", () => {
    const mod = inpModelo.value.trim();
    if (!/^[a-zA-Z0-9._:/-]{2,80}$/.test(mod)) {
      alert(tr("ia.erro_modelo_invalido", "Informe um nome de modelo válido (ex: qwen2.5:7b)."));
      return;
    }
    modalModelo.classList.add("oculto");
    Painel.abrirTerminalComComando(`ollama pull ${mod}`);
  });

  btnFecharModelo.addEventListener("click", () => modalModelo.classList.add("oculto"));
  btnFecharModeloRodape.addEventListener("click", () => modalModelo.classList.add("oculto"));
  btnAtualizar.addEventListener("click", carregarDados);

  await carregarDados();
}
