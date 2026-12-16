export async function iniciarCard(elementoCard, Painel) {
  const CARD_ID = "docker";
  const tr = (k, fb) => window.Painel?.t?.(k, fb) || fb;

  const bannerDep = elementoCard.querySelector(".dk-banner-dep");
  const msgDep = elementoCard.querySelector(".dk-msg-dep");
  const bannerServico = elementoCard.querySelector(".dk-banner-servico");
  const bannerCompose = elementoCard.querySelector(".dk-banner-compose");
  const conteudo = elementoCard.querySelector(".dk-conteudo");

  const badgeAtivos = elementoCard.querySelector(".dk-cont-ativos");
  const badgeParados = elementoCard.querySelector(".dk-cont-parados");
  const badgeStacks = elementoCard.querySelector(".dk-cont-stacks");

  const secaoStacks = elementoCard.querySelector(".dk-secao-stacks");
  const tbodyStacks = elementoCard.querySelector(".dk-lista-stacks");
  const tplStack = elementoCard.querySelector(".tpl-dk-stack");

  const tbody = elementoCard.querySelector(".dk-lista");
  const msgVazio = elementoCard.querySelector(".dk-vazio");
  const tplLinha = elementoCard.querySelector(".tpl-dk-linha");

  const btnAtualizar = elementoCard.querySelector(".dk-btn-atualizar");
  const btnPrune = elementoCard.querySelector(".dk-btn-prune");
  const btnNovoCompose = elementoCard.querySelector(".dk-btn-novo-compose");
  const btnInstCompose = elementoCard.querySelector(".dk-btn-inst-compose");

  // Modal Compose
  const modalCompose = elementoCard.querySelector(".dk-modal-compose");
  const tituloCompose = elementoCard.querySelector(".dk-modal-compose-titulo");
  const inpStackNome = elementoCard.querySelector(".dk-inp-stack-nome");
  const inpStackYaml = elementoCard.querySelector(".dk-textarea-yaml");
  const feedbackCompose = elementoCard.querySelector(".dk-compose-feedback");
  const btnSalvarStack = elementoCard.querySelector(".dk-btn-salvar-stack");
  const btnFecharCompose = elementoCard.querySelector(".dk-btn-fechar-compose");
  const btnFecharComposeRodape = elementoCard.querySelector(".dk-btn-fechar-compose-rodape");

  // Modal Logs
  const modalLogs = elementoCard.querySelector(".dk-modal-logs");
  const tituloLogs = elementoCard.querySelector(".dk-modal-logs-titulo");
  const preLogs = elementoCard.querySelector(".dk-logs-conteudo");
  const btnFecharLogs = elementoCard.querySelector(".dk-btn-fechar-logs");
  const btnFecharLogsRodape = elementoCard.querySelector(".dk-btn-fechar-logs-rodape");
  const btnRecarregarLogs = elementoCard.querySelector(".dk-btn-recarregar-logs");

  const TEMPLATES = {
    whoami: {
      nome: "teste-whoami",
      yaml: `services:
  whoami:
    image: traefik/whoami
    container_name: teste-whoami
    restart: unless-stopped
    ports:
      - "8091:80"`
    },
    portainer: {
      nome: "portainer",
      yaml: `services:
  portainer:
    image: portainer/portainer-ce:latest
    container_name: portainer
    restart: unless-stopped
    ports:
      - "9000:9000"
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      - portainer_data:/data

volumes:
  portainer_data:`
    },
    openwebui: {
      nome: "open-webui",
      yaml: `services:
  open-webui:
    image: ghcr.io/open-webui/open-webui:main
    container_name: open-webui
    restart: unless-stopped
    ports:
      - "3080:8080"
    extra_hosts:
      - "host.docker.internal:host-gateway"
    volumes:
      - open_webui_data:/app/backend/data

volumes:
  open_webui_data:`
    },
    uptime: {
      nome: "uptime-kuma",
      yaml: `services:
  uptime-kuma:
    image: louislam/uptime-kuma:1
    container_name: uptime-kuma
    restart: unless-stopped
    ports:
      - "3001:3001"
    volumes:
      - uptime_kuma_data:/app/data

volumes:
  uptime_kuma_data:`
    }
  };

  let containerLogAtual = "";

  function textoParaBase64(texto) {
    const bytes = new TextEncoder().encode(texto);
    let bin = "";
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin);
  }

  async function carregarDados() {
    const res = await Painel.rodarScript(CARD_ID, "listar.sh");
    if (!res.ok) {
      bannerServico.classList.remove("oculto");
      conteudo.classList.add("oculto");
      return;
    }

    let dados = { instalado: false, servico_ativo: false, compose_instalado: false, stacks: [], containers: [] };
    try {
      dados = JSON.parse(res.saida || "{}");
    } catch (_) {
      dados = { instalado: false, servico_ativo: false, compose_instalado: false, stacks: [], containers: [] };
    }

    if (!dados.instalado) {
      bannerDep.classList.remove("oculto");
      bannerServico.classList.add("oculto");
      conteudo.classList.add("oculto");
      return;
    }

    bannerDep.classList.add("oculto");

    if (!dados.servico_ativo) {
      bannerServico.classList.remove("oculto");
      conteudo.classList.add("oculto");
      return;
    }

    bannerServico.classList.add("oculto");
    conteudo.classList.remove("oculto");

    if (!dados.compose_instalado) {
      bannerCompose.classList.remove("oculto");
    } else {
      bannerCompose.classList.add("oculto");
    }

    // Stacks
    const stacks = Array.isArray(dados.stacks) ? dados.stacks : [];
    badgeStacks.textContent = `${stacks.length} ${stacks.length === 1 ? tr("dk.stack_s", "stack") : tr("dk.stack_p", "stacks")}`;
    tbodyStacks.replaceChildren();

    if (stacks.length > 0) {
      secaoStacks.classList.remove("oculto");
      for (const st of stacks) {
        const cloneSt = tplStack.content.cloneNode(true);
        const celStNome = cloneSt.querySelector(".dk-st-nome");
        celStNome.textContent = st.nome;
        celStNome.title = `/opt/meu-painel-stacks/${st.nome}/docker-compose.yml`;

        const celStServ = cloneSt.querySelector(".dk-st-servicos");
        celStServ.textContent = st.servicos || "—";
        celStServ.title = st.servicos || "";

        cloneSt.querySelector(".dk-btn-st-up").addEventListener("click", () => {
          executarAcaoStack(st.nome, "up");
        });
        cloneSt.querySelector(".dk-btn-st-editar").addEventListener("click", () => {
          abrirModalCompose(st.nome, st.yaml);
        });
        cloneSt.querySelector(".dk-btn-st-down").addEventListener("click", () => {
          executarAcaoStack(st.nome, "down");
        });
        cloneSt.querySelector(".dk-btn-st-rm").addEventListener("click", () => {
          if (confirm(`${tr("dk.confirm_rm_stack", "Derrubar e remover completamente a stack")} "${st.nome}"?`)) {
            executarAcaoStack(st.nome, "rm");
          }
        });

        tbodyStacks.appendChild(cloneSt);
      }
    } else {
      secaoStacks.classList.add("oculto");
    }

    // Containers
    const lista = Array.isArray(dados.containers) ? dados.containers : [];
    let ativos = 0;
    let parados = 0;
    tbody.replaceChildren();

    if (lista.length === 0) {
      msgVazio.classList.remove("oculto");
      badgeAtivos.textContent = `0 ${tr("dk.ativo_p", "ativos")}`;
      badgeParados.textContent = `0 ${tr("dk.parado_p", "parados")}`;
      return;
    }
    msgVazio.classList.add("oculto");

    for (const c of lista) {
      if (c.ativo) ativos++;
      else parados++;

      const clone = tplLinha.content.cloneNode(true);
      const dot = clone.querySelector(".dk-dot");
      dot.classList.add(c.ativo ? "ativo" : "parado");
      dot.title = c.status || (c.ativo ? tr("dk.em_execucao", "Em execução") : tr("dk.parado_status", "Parado"));

      const celNome = clone.querySelector(".dk-cel-nome");
      celNome.textContent = c.nome;
      celNome.title = `${c.nome} (${c.id})`;

      const celImagem = clone.querySelector(".dk-cel-imagem");
      celImagem.textContent = c.imagem;
      celImagem.title = c.imagem;

      const celRecursos = clone.querySelector(".dk-cel-recursos");
      celRecursos.textContent = c.ativo ? `${c.cpu} | ${c.memoria}` : "—";
      celRecursos.title = c.ativo ? `CPU: ${c.cpu} / RAM: ${c.memoria}` : tr("dk.parado_status", "Parado");

      const celPortas = clone.querySelector(".dk-cel-portas");
      celPortas.textContent = c.portas || "—";
      celPortas.title = c.portas || tr("dk.sem_portas", "Sem portas publicadas");

      const btnStart = clone.querySelector(".dk-btn-start");
      btnStart.title = tr("dk.tip_start", "Iniciar");
      const btnStop = clone.querySelector(".dk-btn-stop");
      btnStop.title = tr("dk.tip_stop", "Parar");
      const btnRestart = clone.querySelector(".dk-btn-restart");
      btnRestart.title = tr("dk.tip_restart", "Reiniciar");
      const btnLogs = clone.querySelector(".dk-btn-logs");
      btnLogs.title = tr("dk.tip_logs", "Ver Logs");
      const btnRm = clone.querySelector(".dk-btn-rm");
      btnRm.title = tr("dk.tip_rm", "Remover Container");

      if (c.ativo) {
        btnStart.classList.add("oculto");
      } else {
        btnStop.classList.add("oculto");
        btnRestart.classList.add("oculto");
      }

      btnStart.addEventListener("click", () => executarAcao(c.id, "start"));
      btnStop.addEventListener("click", () => executarAcao(c.id, "stop"));
      btnRestart.addEventListener("click", () => executarAcao(c.id, "restart"));
      btnLogs.addEventListener("click", () => abrirLogs(c.id, c.nome));
      btnRm.addEventListener("click", () => {
        if (confirm(`${tr("dk.confirm_rm_cont", "Remover permanentemente o container")} "${c.nome}"?`)) {
          executarAcao(c.id, "rm");
        }
      });

      tbody.appendChild(clone);
    }

    badgeAtivos.textContent = `${ativos} ${ativos === 1 ? tr("dk.ativo_s", "ativo") : tr("dk.ativo_p", "ativos")}`;
    badgeParados.textContent = `${parados} ${parados === 1 ? tr("dk.parado_s", "parado") : tr("dk.parado_p", "parados")}`;
  }

  function abrirModalCompose(nome = "", yaml = "") {
    feedbackCompose.classList.add("oculto");
    if (nome) {
      tituloCompose.textContent = `${tr("dk.modal_edit_stack", "Editar Stack:")} ${nome}`;
      inpStackNome.value = nome;
      inpStackNome.disabled = true;
      inpStackYaml.value = yaml;
    } else {
      tituloCompose.textContent = tr("dk.modal_nova_stack", "Nova Stack (Docker Compose)");
      inpStackNome.value = TEMPLATES.whoami.nome;
      inpStackNome.disabled = false;
      inpStackYaml.value = TEMPLATES.whoami.yaml;
    }
    modalCompose.classList.remove("oculto");
  }

  function fecharModalCompose() {
    modalCompose.classList.add("oculto");
  }

  async function salvarESubirStack() {
    const nome = inpStackNome.value.trim().toLowerCase();
    const yaml = inpStackYaml.value.trim();

    if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(nome)) {
      feedbackCompose.textContent = tr("dk.erro_nome_stack", "Nome inválido. Use apenas letras minúsculas, números e hífen (ex: teste-whoami).");
      feedbackCompose.classList.remove("oculto");
      return;
    }
    if (!yaml) {
      feedbackCompose.textContent = tr("dk.erro_yaml_vazio", "O conteúdo do docker-compose.yml não pode ficar vazio.");
      feedbackCompose.classList.remove("oculto");
      return;
    }

    btnSalvarStack.disabled = true;
    feedbackCompose.textContent = tr("dk.subindo_stack", "Baixando imagem e subindo stack... Aguarde.");
    feedbackCompose.classList.remove("oculto");

    const res = await Painel.rodarScript(CARD_ID, "salvar_stack.sh", {
      STACK_NOME: nome,
      YAML_B64: textoParaBase64(yaml)
    });

    btnSalvarStack.disabled = false;

    if (!res.ok) {
      feedbackCompose.textContent = res.erro || res.saida || tr("dk.erro_subir_stack", "Falha ao subir a stack Docker Compose.");
      feedbackCompose.classList.remove("oculto");
      return;
    }

    fecharModalCompose();
    await carregarDados();
  }

  async function executarAcaoStack(nome, operacao) {
    await Painel.rodarScript(CARD_ID, "acao_stack.sh", {
      STACK_NOME: nome,
      OPERACAO: operacao
    });
    await carregarDados();
  }

  async function executarAcao(id, operacao) {
    await Painel.rodarScript(CARD_ID, "acao.sh", {
      CONTAINER_ID: id,
      OPERACAO: operacao
    });
    await carregarDados();
  }

  async function abrirLogs(id, nome) {
    containerLogAtual = id;
    tituloLogs.textContent = `Logs: ${nome}`;
    preLogs.textContent = tr("dk.logs_carregando", "Carregando logs...");
    modalLogs.classList.remove("oculto");

    const res = await Painel.rodarScript(CARD_ID, "logs.sh", {
      CONTAINER_ID: id
    });
    preLogs.textContent = res.ok
      ? (res.saida || tr("dk.logs_vazio", "Nenhuma saída registrada nos logs."))
      : (res.erro || tr("dk.logs_erro", "Erro ao ler logs do container."));
    preLogs.scrollTop = preLogs.scrollHeight;
  }

  function fecharModalLogs() {
    modalLogs.classList.add("oculto");
    containerLogAtual = "";
  }

  elementoCard.querySelector(".dk-btn-inst-debian").addEventListener("click", () => {
    Painel.abrirTerminalComComando(
      "DEBIAN_FRONTEND=noninteractive apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y docker.io docker-compose && systemctl enable --now docker"
    );
  });

  elementoCard.querySelector(".dk-btn-inst-oficial").addEventListener("click", () => {
    Painel.abrirTerminalComComando(
      "curl -fsSL https://get.docker.com | sh && systemctl enable --now docker"
    );
  });

  btnInstCompose.addEventListener("click", () => {
    Painel.abrirTerminalComComando(
      "DEBIAN_FRONTEND=noninteractive apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y docker-compose"
    );
  });

  elementoCard.querySelector(".dk-btn-iniciar-daemon").addEventListener("click", () => {
    Painel.abrirTerminalComComando("systemctl enable --now docker");
  });

  elementoCard.querySelectorAll(".dk-tpl-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const chave = btn.getAttribute("data-tpl");
      const tpl = TEMPLATES[chave];
      if (tpl) {
        if (!inpStackNome.disabled) inpStackNome.value = tpl.nome;
        inpStackYaml.value = tpl.yaml;
      }
    });
  });

  btnNovoCompose.addEventListener("click", () => abrirModalCompose());
  btnFecharCompose.addEventListener("click", fecharModalCompose);
  btnFecharComposeRodape.addEventListener("click", fecharModalCompose);
  btnSalvarStack.addEventListener("click", salvarESubirStack);

  btnAtualizar.addEventListener("click", carregarDados);

  btnPrune.addEventListener("click", async () => {
    if (!confirm(tr("dk.confirm_prune", "Remover todos os containers parados, redes não utilizadas e imagens órfãs?"))) {
      return;
    }
    await Painel.rodarScript(CARD_ID, "prune.sh");
    await carregarDados();
  });

  btnFecharLogs.addEventListener("click", fecharModalLogs);
  btnFecharLogsRodape.addEventListener("click", fecharModalLogs);
  btnRecarregarLogs.addEventListener("click", () => {
    if (containerLogAtual) {
      const nomeAtual = tituloLogs.textContent.replace(/^Logs:\s*/, "");
      abrirLogs(containerLogAtual, nomeAtual);
    }
  });

  await carregarDados();
}
