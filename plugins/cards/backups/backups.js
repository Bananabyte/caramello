export async function iniciarCard(elementoCard, Painel) {
  const CARD_ID = "backups";
  const tr = (k, fb) => window.Painel?.t?.(k, fb) || fb;

  const badgeRotinas = elementoCard.querySelector(".bk-cont-rotinas");
  const badgeArquivos = elementoCard.querySelector(".bk-cont-arquivos");
  const badgeTamanho = elementoCard.querySelector(".bk-cont-tamanho");
  const badgeRclone = elementoCard.querySelector(".bk-badge-rclone");

  const tbodyRotinas = elementoCard.querySelector(".bk-lista-rotinas");
  const vazioRotinas = elementoCard.querySelector(".bk-vazio-rotinas");
  const tplRotina = elementoCard.querySelector(".tpl-bk-rotina");

  const tbodyArquivos = elementoCard.querySelector(".bk-lista-arquivos");
  const vazioArquivos = elementoCard.querySelector(".bk-vazio-arquivos");
  const tplArquivo = elementoCard.querySelector(".tpl-bk-arquivo");

  const btnNovaRotina = elementoCard.querySelector(".bk-btn-nova-rotina");
  const btnAtualizar = elementoCard.querySelector(".bk-btn-atualizar");

  // Modal Rotina
  const modalRotina = elementoCard.querySelector(".bk-modal-rotina");
  const modalTitulo = elementoCard.querySelector(".bk-modal-titulo");
  const inpNome = elementoCard.querySelector(".bk-inp-nome");
  const inpDestino = elementoCard.querySelector(".bk-inp-destino");
  const inpCaminhos = elementoCard.querySelector(".bk-textarea");
  const chkMysql = elementoCard.querySelector(".bk-chk-mysql");
  const chkPg = elementoCard.querySelector(".bk-chk-pg");
  const btnConfigRclone = elementoCard.querySelector(".bk-btn-config-rclone");
  const selRemote = elementoCard.querySelector(".bk-sel-remote");
  const inpRemotePasta = elementoCard.querySelector(".bk-inp-remote-pasta");
  const selAgenda = elementoCard.querySelector(".bk-sel-agenda");
  const grupoCronCustom = elementoCard.querySelector(".bk-grupo-cron-custom");
  const inpCron = elementoCard.querySelector(".bk-inp-cron");
  const inpRetencao = elementoCard.querySelector(".bk-inp-retencao");
  const modalFeedback = elementoCard.querySelector(".bk-modal-feedback");
  const btnSalvar = elementoCard.querySelector(".bk-btn-salvar");
  const btnFecharModal = elementoCard.querySelector(".bk-btn-fechar-modal");
  const btnFecharRodape = elementoCard.querySelector(".bk-btn-fechar-rodape");

  // Modal Log
  const modalLog = elementoCard.querySelector(".bk-modal-log");
  const preLogSaida = elementoCard.querySelector(".bk-log-saida");
  const btnFecharLog = elementoCard.querySelector(".bk-btn-fechar-log");
  const btnFecharLogRodape = elementoCard.querySelector(".bk-btn-fechar-log-rodape");

  const LABELS_AGENDA = {
    "manual": tr("bk.ag_manual", "Manual"),
    "0 3 * * *": tr("bk.ag_diario", "Diário (03:00)"),
    "0 */6 * * *": tr("bk.ag_6h", "A cada 6h"),
    "0 2 * * 0": tr("bk.ag_semanal", "Semanal (Dom 02:00)"),
    "0 4 1 * *": tr("bk.ag_mensal", "Mensal (Dia 1 04:00)")
  };

  let rcloneInstalado = false;
  let remotesDisponiveis = [];

  function textoParaBase64(texto) {
    const bytes = new TextEncoder().encode(texto);
    let bin = "";
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin);
  }

  function formatarAgenda(cron) {
    if (!cron || cron === "manual") return tr("bk.ag_manual", "Manual");
    return LABELS_AGENDA[cron] || cron;
  }

  function atualizarSelectRemotes(valorSelecionado = "") {
    selRemote.replaceChildren();
    const optNenhum = document.createElement("option");
    optNenhum.value = "";
    optNenhum.textContent = tr("bk.opt_sem_nuvem", "Não enviar para nuvem (apenas local)");
    selRemote.appendChild(optNenhum);

    for (const rem of remotesDisponiveis) {
      const opt = document.createElement("option");
      opt.value = rem;
      opt.textContent = `${rem} (rclone)`;
      selRemote.appendChild(opt);
    }

    if (valorSelecionado && !remotesDisponiveis.includes(valorSelecionado)) {
      const optExtra = document.createElement("option");
      optExtra.value = valorSelecionado;
      optExtra.textContent = `${valorSelecionado} ${tr("bk.tag_configurado", "(configurado)")}`;
      selRemote.appendChild(optExtra);
    }

    selRemote.value = valorSelecionado || "";
  }

  async function carregarDados() {
    const res = await Painel.rodarScript(CARD_ID, "listar.sh");
    if (!res.ok) return;

    let dados = { rotinas: [], arquivos: [], total_tamanho: "0 B", rclone_instalado: false, remotes: [] };
    try {
      dados = JSON.parse(res.saida || "{}");
    } catch (_) {
      dados = { rotinas: [], arquivos: [], total_tamanho: "0 B", rclone_instalado: false, remotes: [] };
    }

    rcloneInstalado = Boolean(dados.rclone_instalado);
    remotesDisponiveis = Array.isArray(dados.remotes) ? dados.remotes : [];

    badgeRclone.classList.remove("badge-success", "badge-muted");
    if (rcloneInstalado) {
      badgeRclone.textContent = remotesDisponiveis.length > 0
        ? `rclone: ${remotesDisponiveis.length} ${tr("bk.rclone_remotos", "remoto(s)")}`
        : tr("bk.rclone_instalado", "rclone: instalado");
      badgeRclone.classList.add(remotesDisponiveis.length > 0 ? "badge-success" : "badge-muted");
    } else {
      badgeRclone.textContent = tr("bk.rclone_ausente", "rclone: ausente");
      badgeRclone.classList.add("badge-muted");
    }

    const rotinas = Array.isArray(dados.rotinas) ? dados.rotinas : [];
    const arquivos = Array.isArray(dados.arquivos) ? dados.arquivos : [];

    badgeRotinas.textContent = `${rotinas.length} ${rotinas.length === 1 ? tr("bk.rotina_s", "rotina") : tr("bk.rotina_p", "rotinas")}`;
    badgeArquivos.textContent = `${arquivos.length} ${arquivos.length === 1 ? tr("bk.arq_s", "arquivo salvo") : tr("bk.arq_p", "arquivos salvos")}`;
    badgeTamanho.textContent = dados.total_tamanho || "0 B";

    // Renderizar Rotinas
    tbodyRotinas.replaceChildren();
    if (rotinas.length === 0) {
      vazioRotinas.classList.remove("oculto");
    } else {
      vazioRotinas.classList.add("oculto");
      for (const r of rotinas) {
        const clone = tplRotina.content.cloneNode(true);
        const dot = clone.querySelector(".bk-dot");
        const agendado = r.cron && r.cron !== "manual";
        dot.classList.add(r.ativo && agendado ? "ativo" : "pausado");
        dot.title = !agendado ? tr("bk.tip_manual", "Somente Manual") : (r.ativo ? tr("bk.tip_ag_ativo", "Agendamento Ativo") : tr("bk.tip_ag_pausado", "Agendamento Pausado"));

        const celNome = clone.querySelector(".bk-rot-nome");
        celNome.textContent = r.nome;
        celNome.title = `Local: ${r.destino}${r.rclone_remote ? ` | ${tr("bk.tip_nuvem", "Nuvem:")} ${r.rclone_remote}:${r.rclone_pasta}` : ""}`;

        const itens = [];
        if (Array.isArray(r.caminhos) && r.caminhos.length > 0) {
          itens.push(`${r.caminhos.length} ${tr("bk.pasta_s", "pasta(s)")}`);
        }
        if (r.mysql) itens.push("MariaDB");
        if (r.postgresql) itens.push("PostgreSQL");
        if (r.rclone_remote) itens.push(`-> ${r.rclone_remote}:`);
        const resumoOrigem = itens.join(" + ") || tr("bk.nenhum_item", "Nenhum item");

        const celOrigem = clone.querySelector(".bk-rot-origem");
        celOrigem.textContent = resumoOrigem;
        celOrigem.title = [
          ...(r.caminhos || []),
          r.mysql ? "Dump MariaDB/MySQL" : "",
          r.postgresql ? "Dump PostgreSQL" : "",
          r.rclone_remote ? `Nuvem: ${r.rclone_remote}:${r.rclone_pasta}` : ""
        ].filter(Boolean).join(", ");

        const celAgenda = clone.querySelector(".bk-rot-agenda");
        celAgenda.textContent = formatarAgenda(r.cron);
        celAgenda.title = r.cron || "Manual";

        const btnRodar = clone.querySelector(".bk-btn-rodar-agora");
        const btnEditar = clone.querySelector(".bk-btn-editar");
        const btnPausar = clone.querySelector(".bk-btn-pausar");
        const btnExcluir = clone.querySelector(".bk-btn-excluir");

        if (!agendado) {
          btnPausar.classList.add("oculto");
        }

        btnRodar.addEventListener("click", () => executarBackupAgora(r.nome));
        btnEditar.addEventListener("click", () => abrirModalRotina(r));
        btnPausar.addEventListener("click", async () => {
          await Painel.rodarScript(CARD_ID, "alternar.sh", { ROTINA_NOME: r.nome });
          await carregarDados();
        });
        btnExcluir.addEventListener("click", async () => {
          if (confirm(`${tr("bk.confirm_del_rotina_1", "Excluir a rotina")} "${r.nome}"? ${tr("bk.confirm_del_rotina_2", "(Os arquivos .tar.gz já gerados serão mantidos)")}`)) {
            await Painel.rodarScript(CARD_ID, "excluir_rotina.sh", { ROTINA_NOME: r.nome });
            await carregarDados();
          }
        });

        tbodyRotinas.appendChild(clone);
      }
    }

    // Renderizar Arquivos
    tbodyArquivos.replaceChildren();
    if (arquivos.length === 0) {
      vazioArquivos.classList.remove("oculto");
    } else {
      vazioArquivos.classList.add("oculto");
      for (const arq of arquivos) {
        const clone = tplArquivo.content.cloneNode(true);
        const celNome = clone.querySelector(".bk-arq-nome");
        celNome.textContent = arq.nome;
        celNome.title = arq.caminho;

        clone.querySelector(".bk-arq-data").textContent = arq.data;
        clone.querySelector(".bk-arq-tam").textContent = arq.tamanho;

        const btnRest = clone.querySelector(".bk-btn-restaurar");
        btnRest.title = tr("bk.tip_restaurar", "Abrir comando de restauração no Terminal Web");
        btnRest.addEventListener("click", () => {
          Painel.abrirTerminalComComando(`tar -xzvf "${arq.caminho}" -C /`);
        });

        const btnDelArq = clone.querySelector(".bk-btn-del-arq");
        btnDelArq.title = tr("bk.tip_del_arq", "Apagar arquivo de backup");
        btnDelArq.addEventListener("click", async () => {
          if (confirm(`${tr("bk.confirm_del_arq", "Apagar permanentemente o arquivo")} "${arq.nome}"?`)) {
            await Painel.rodarScript(CARD_ID, "excluir_arquivo.sh", {
              ARQUIVO_B64: textoParaBase64(arq.caminho)
            });
            await carregarDados();
          }
        });

        tbodyArquivos.appendChild(clone);
      }
    }
  }

  function abrirModalRotina(rotina = null) {
    modalFeedback.classList.add("oculto");
    if (rotina) {
      modalTitulo.textContent = `${tr("bk.modal_editar", "Editar Rotina:")} ${rotina.nome}`;
      inpNome.value = rotina.nome;
      inpNome.disabled = true;
      inpDestino.value = rotina.destino || "/var/backups/meu-painel";
      inpCaminhos.value = (rotina.caminhos || []).join("\n");
      chkMysql.checked = Boolean(rotina.mysql);
      chkPg.checked = Boolean(rotina.postgresql);
      atualizarSelectRemotes(rotina.rclone_remote || "");
      inpRemotePasta.value = rotina.rclone_pasta || "Backup_Servidor";
      inpRetencao.value = rotina.retencao || 7;

      const cronVal = rotina.cron || "manual";
      if (Object.prototype.hasOwnProperty.call(LABELS_AGENDA, cronVal)) {
        selAgenda.value = cronVal;
        grupoCronCustom.classList.add("oculto");
      } else {
        selAgenda.value = "custom";
        inpCron.value = cronVal;
        grupoCronCustom.classList.remove("oculto");
      }
    } else {
      modalTitulo.textContent = tr("bk.modal_nova", "Nova Rotina de Backup");
      inpNome.value = "";
      inpNome.disabled = false;
      inpDestino.value = "/var/backups/meu-painel";
      inpCaminhos.value = "";
      chkMysql.checked = false;
      chkPg.checked = false;
      atualizarSelectRemotes("");
      inpRemotePasta.value = "Backup_Servidor";
      selAgenda.value = "0 3 * * *";
      grupoCronCustom.classList.add("oculto");
      inpCron.value = "0 3 * * *";
      inpRetencao.value = 7;
    }
    modalRotina.classList.remove("oculto");
  }

  function fecharModalRotina() {
    modalRotina.classList.add("oculto");
  }

  async function salvarRotina() {
    const nome = inpNome.value.trim().toLowerCase();
    const destino = inpDestino.value.trim() || "/var/backups/meu-painel";
    const caminhos = inpCaminhos.value
      .split("\n")
      .map(l => l.trim())
      .filter(Boolean);
    const mysql = chkMysql.checked;
    const postgresql = chkPg.checked;
    const rclone_remote = selRemote.value.trim();
    const rclone_pasta = inpRemotePasta.value.trim() || "Backup_Servidor";
    const retencao = parseInt(inpRetencao.value, 10) || 7;
    const cron = selAgenda.value === "custom" ? inpCron.value.trim() : selAgenda.value;

    if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(nome)) {
      modalFeedback.textContent = tr("bk.erro_nome", "Nome inválido. Use apenas letras minúsculas, números e hífen.");
      modalFeedback.classList.remove("oculto");
      return;
    }

    if (caminhos.length === 0 && !mysql && !postgresql) {
      modalFeedback.textContent = tr("bk.erro_vazio", "Selecione ao menos uma pasta/arquivo ou um banco de dados para backup.");
      modalFeedback.classList.remove("oculto");
      return;
    }

    const payload = {
      nome,
      destino,
      caminhos,
      mysql,
      postgresql,
      rclone_remote,
      rclone_pasta,
      cron,
      retencao,
      ativo: true
    };

    btnSalvar.disabled = true;
    const res = await Painel.rodarScript(CARD_ID, "salvar_rotina.sh", {
      DADOS_B64: textoParaBase64(JSON.stringify(payload))
    });
    btnSalvar.disabled = false;

    if (!res.ok) {
      modalFeedback.textContent = res.erro || tr("bk.erro_salvar", "Erro ao salvar rotina de backup.");
      modalFeedback.classList.remove("oculto");
      return;
    }

    fecharModalRotina();
    await carregarDados();
  }

  async function executarBackupAgora(nome) {
    preLogSaida.textContent = `${tr("bk.exec_1", "Executando backup da rotina")} "${nome}"... ${tr("bk.exec_2", "Aguarde.")}`;
    modalLog.classList.remove("oculto");

    const res = await Painel.rodarScript(CARD_ID, "executar.sh", {
      ROTINA_NOME: nome
    });

    preLogSaida.textContent = res.ok
      ? (res.saida || tr("bk.exec_ok", "Backup concluído com sucesso!"))
      : (res.erro || res.saida || tr("bk.exec_erro", "Falha ao executar o backup."));

    await carregarDados();
  }

  btnConfigRclone.addEventListener("click", () => {
    const cmd = rcloneInstalado
      ? "rclone listremotes"
      : "DEBIAN_FRONTEND=noninteractive apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y rclone && rclone version";
    Painel.abrirTerminalComComando(cmd);
  });

  selAgenda.addEventListener("change", () => {
    if (selAgenda.value === "custom") {
      grupoCronCustom.classList.remove("oculto");
    } else {
      grupoCronCustom.classList.add("oculto");
    }
  });

  btnNovaRotina.addEventListener("click", () => abrirModalRotina(null));
  btnFecharModal.addEventListener("click", fecharModalRotina);
  btnFecharRodape.addEventListener("click", fecharModalRotina);
  btnSalvar.addEventListener("click", salvarRotina);

  btnFecharLog.addEventListener("click", () => modalLog.classList.add("oculto"));
  btnFecharLogRodape.addEventListener("click", () => modalLog.classList.add("oculto"));

  btnAtualizar.addEventListener("click", carregarDados);

  await carregarDados();
}
