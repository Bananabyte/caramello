export async function iniciarCard(elementoCard, Painel) {
  const CARD_ID = "smart";
  const tr = (k, fb) => window.Painel?.t?.(k, fb) || fb;
  const traduzirSaude = (v) => ({
    "Virtualizado": tr("sm.saude_virt", "Virtualizado"),
    "Saudável": tr("sm.saude_ok", "Saudável"),
    "Alerta": tr("sm.saude_alerta", "Alerta"),
    "Crítico": tr("sm.saude_critico", "Crítico")
  }[v] || v || "N/A");

  const bannerDep = elementoCard.querySelector(".sm-banner-dep");
  const msgDep = elementoCard.querySelector(".sm-msg-dep");
  const btnInstalarDep = elementoCard.querySelector(".sm-btn-instalar-dep");
  const conteudo = elementoCard.querySelector(".sm-conteudo");

  const badgeSaudaveis = elementoCard.querySelector(".sm-cont-saudaveis");
  const badgeAlertas = elementoCard.querySelector(".sm-cont-alertas");
  const txtUltimaVerif = elementoCard.querySelector(".sm-ultima-verif");
  const txtDaemon = elementoCard.querySelector(".sm-daemon-status");

  const tbody = elementoCard.querySelector(".sm-lista");
  const msgVazio = elementoCard.querySelector(".sm-vazio");
  const tplLinha = elementoCard.querySelector(".tpl-sm-linha");

  const btnTesteTodos = elementoCard.querySelector(".sm-btn-teste-todos");
  const btnAtualizar = elementoCard.querySelector(".sm-btn-atualizar");

  // Modal Detalhes
  const modalDetalhes = elementoCard.querySelector(".sm-modal-detalhes");
  const modalTitulo = elementoCard.querySelector(".sm-modal-titulo");
  const preDetalhes = elementoCard.querySelector(".sm-detalhes-conteudo");
  const btnFecharModal = elementoCard.querySelector(".sm-btn-fechar-modal");
  const btnFecharRodape = elementoCard.querySelector(".sm-btn-fechar-rodape");
  const btnTesteCurto = elementoCard.querySelector(".sm-btn-teste-curto");
  const btnTesteLongo = elementoCard.querySelector(".sm-btn-teste-longo");

  let discoSelecionado = "";
  let discosSuportados = [];

  async function carregarDados() {
    const res = await Painel.rodarScript(CARD_ID, "listar.sh");
    if (!res.ok) return;

    let dados = { instalado: false, daemon_ativo: false, discos: [] };
    try {
      dados = JSON.parse(res.saida || "{}");
    } catch (_) {
      dados = { instalado: false, daemon_ativo: false, discos: [] };
    }

    if (!dados.instalado) {
      msgDep.textContent = "Ferramenta 'smartctl' não instalada (pacote: smartmontools).";
      bannerDep.classList.remove("oculto");
      conteudo.classList.add("oculto");
      return;
    }

    bannerDep.classList.add("oculto");
    conteudo.classList.remove("oculto");

    txtDaemon.textContent = dados.daemon_ativo
      ? tr("sm.daemon_ativo", "SMART daemon: Ativo (smartmontools.service)")
      : tr("sm.daemon_inativo", "SMART daemon: Inativo (smartmontools.service)");

    const agora = new Date();
    const hh = String(agora.getHours()).padStart(2, "0");
    const mm = String(agora.getMinutes()).padStart(2, "0");
    txtUltimaVerif.textContent = `${tr("sm.ultima_verif", "Última verificação: hoje,")} ${hh}:${mm}`;

    const lista = Array.isArray(dados.discos) ? dados.discos : [];
    discosSuportados = lista.filter(d => d.suportado).map(d => d.dispositivo);

    let saudaveis = 0;
    let alertas = 0;
    tbody.replaceChildren();

    if (lista.length === 0) {
      msgVazio.classList.remove("oculto");
      badgeSaudaveis.textContent = tr("sm.saudavel_zero", "0 discos saudáveis");
      badgeAlertas.textContent = `0 ${tr("sm.alerta_p", "alertas")}`;
      return;
    }
    msgVazio.classList.add("oculto");

    for (const d of lista) {
      if (d.nivel === "ok") saudaveis++;
      else if (d.nivel === "alerta" || d.nivel === "critico") alertas++;

      const clone = tplLinha.content.cloneNode(true);
      const dot = clone.querySelector(".sm-dot");
      dot.classList.add(d.nivel || "muted");

      clone.querySelector(".sm-disco-dev").textContent = d.dispositivo;
      clone.querySelector(".sm-disco-tipo").textContent = `(${!d.tipo || d.tipo === "Disco" ? tr("sm.disco_padrao", "Disco") : (d.tipo === "Virtualizado" ? tr("sm.saude_virt", "Virtualizado") : d.tipo)})`;

      const celModelo = clone.querySelector(".sm-modelo-nome");
      celModelo.textContent = !d.modelo || d.modelo === "Disco Genérico" ? tr("sm.disco_generico", "Disco Genérico") : d.modelo;
      celModelo.title = celModelo.textContent;

      const celSerial = clone.querySelector(".sm-modelo-serial");
      celSerial.textContent = d.serial || "S/N: N/A";
      celSerial.title = d.serial || "S/N: N/A";

      const celTemp = clone.querySelector(".sm-cel-temp");
      if (typeof d.temperatura === "number" && d.temperatura > 0) {
        celTemp.textContent = `${d.temperatura} °C`;
        if (d.temperatura >= 55) celTemp.classList.add("critica");
        else if (d.temperatura >= 45) celTemp.classList.add("quente");
      } else {
        celTemp.textContent = "N/A";
      }

      const celHoras = clone.querySelector(".sm-cel-horas");
      if (typeof d.horas === "number" && d.horas >= 0) {
        celHoras.textContent = `${d.horas.toLocaleString("pt-BR")} h`;
      } else {
        celHoras.textContent = "N/A";
      }

      const badge = clone.querySelector(".sm-badge-saude");
      badge.textContent = traduzirSaude(d.saude_texto);
      if (d.nivel === "ok") badge.classList.add("badge-success");
      else if (d.nivel === "alerta") badge.classList.add("badge-warning");
      else if (d.nivel === "critico") badge.classList.add("badge-danger");
      else badge.classList.add("badge-muted");

      const btnAtrib = clone.querySelector(".sm-btn-atributos");
      btnAtrib.title = tr("sm.tip_atributos", "Ver atributos S.M.A.R.T. detalhados");
      const btnTestar = clone.querySelector(".sm-btn-testar");
      btnTestar.title = tr("sm.tip_testar", "Executar autoteste curto (~2 min)");

      if (!d.suportado) {
        btnTestar.disabled = true;
      }

      btnAtrib.addEventListener("click", () => abrirDetalhes(d.dispositivo, d.modelo, d.suportado));
      btnTestar.addEventListener("click", () => executarAutoteste(d.dispositivo, "short"));

      tbody.appendChild(clone);
    }

    badgeSaudaveis.textContent = `${saudaveis} ${saudaveis === 1 ? tr("sm.saudavel_s", "disco saudável") : tr("sm.saudavel_p", "discos saudáveis")}`;
    badgeAlertas.textContent = `${alertas} ${alertas === 1 ? tr("sm.alerta_s", "alerta") : tr("sm.alerta_p", "alertas")}`;
    badgeAlertas.classList.remove("badge-warning", "badge-muted");
    badgeAlertas.classList.add(alertas > 0 ? "badge-warning" : "badge-muted");
  }

  async function abrirDetalhes(dispositivo, modelo, suportado) {
    discoSelecionado = dispositivo;
    modalTitulo.textContent = `S.M.A.R.T.: ${dispositivo} (${modelo || tr("sm.disco_padrao", "Disco")})`;
    preDetalhes.textContent = tr("sm.lendo_atrib", "Lendo atributos S.M.A.R.T. do dispositivo...");
    btnTesteCurto.disabled = !suportado;
    btnTesteLongo.disabled = !suportado;
    modalDetalhes.classList.remove("oculto");

    const res = await Painel.rodarScript(CARD_ID, "detalhes.sh", {
      DISPOSITIVO: dispositivo
    });
    preDetalhes.textContent = res.ok
      ? (res.saida || tr("sm.sem_dados", "Sem dados S.M.A.R.T. retornados."))
      : (res.erro || res.saida || tr("sm.erro_atrib", "Falha ao ler atributos S.M.A.R.T."));
  }

  async function executarAutoteste(dispositivo, modo) {
    const label = modo === "long" ? tr("sm.modo_longo", "completo") : tr("sm.modo_curto", "curto");
    if (!confirm(`${tr("sm.confirm_teste_1", "Iniciar autoteste")} ${label} ${tr("sm.confirm_teste_2", "no disco")} ${dispositivo}?`)) {
      return;
    }
    const res = await Painel.rodarScript(CARD_ID, "teste.sh", {
      DISPOSITIVO: dispositivo,
      MODO: modo
    });
    if (res.ok) {
      alert(res.saida || `${tr("sm.ok_teste_1", "Autoteste")} ${label} ${tr("sm.ok_teste_2", "iniciado em")} ${dispositivo}.`);
    } else {
      alert(res.erro || tr("sm.erro_teste", "Não foi possível iniciar o autoteste."));
    }
  }

  btnInstalarDep.addEventListener("click", () => {
    Painel.abrirTerminalComComando(
      "DEBIAN_FRONTEND=noninteractive apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y smartmontools && systemctl enable --now smartmontools"
    );
  });

  btnTesteTodos.addEventListener("click", async () => {
    if (discosSuportados.length === 0) {
      alert(tr("sm.alerta_sem_suporte", "Nenhum disco físico com suporte a S.M.A.R.T. foi detectado (ambiente virtualizado ou sem suporte)."));
      return;
    }
    if (!confirm(`${tr("sm.confirm_todos_1", "Iniciar autoteste rápido em")} ${discosSuportados.length} ${tr("sm.confirm_todos_2", "disco(s)?")}`)) {
      return;
    }
    for (const dev of discosSuportados) {
      await Painel.rodarScript(CARD_ID, "teste.sh", {
        DISPOSITIVO: dev,
        MODO: "short"
      });
    }
    alert(tr("sm.ok_todos", "Autoteste rápido iniciado nos discos suportados!"));
  });

  btnTesteCurto.addEventListener("click", () => {
    if (discoSelecionado) executarAutoteste(discoSelecionado, "short");
  });

  btnTesteLongo.addEventListener("click", () => {
    if (discoSelecionado) executarAutoteste(discoSelecionado, "long");
  });

  btnFecharModal.addEventListener("click", () => modalDetalhes.classList.add("oculto"));
  btnFecharRodape.addEventListener("click", () => modalDetalhes.classList.add("oculto"));
  btnAtualizar.addEventListener("click", carregarDados);

  if (btnAtualizar) btnAtualizar.title = tr("sm.tip_atualizar", "Atualizar saúde dos discos");
  if (btnTesteTodos) btnTesteTodos.title = tr("sm.tip_teste_todos", "Executar autoteste rápido em todos os discos suportados");
  await carregarDados();
}
