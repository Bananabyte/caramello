const tr = (k, fb) => window.Painel?.t?.(k, fb) || fb;
export async function iniciarCard(elementoCard, Painel) {
  const CARD_ID = "discos";

  const resumoHeader = elementoCard.querySelector(".dc-resumo-discos");
  const btnAtualizar = elementoCard.querySelector(".dc-btn-atualizar");
  const listaDiscos = elementoCard.querySelector(".dc-lista-discos");
  const msgVazio = elementoCard.querySelector(".dc-vazio");
  const msgFeedback = elementoCard.querySelector(".dc-feedback");
  const rodapeStatus = elementoCard.querySelector(".dc-rodape-status");

  const tplDisco = elementoCard.querySelector(".tpl-dc-disco");
  const tplParticao = elementoCard.querySelector(".tpl-dc-particao");

  // Modal Montar
  const modalMontar = elementoCard.querySelector(".dc-modal-montar");
  const btnAbrirMontar = elementoCard.querySelector(".dc-btn-abrir-montar");
  const btnsFecharMontar = elementoCard.querySelectorAll(".dc-fechar-montar");
  const formMontar = elementoCard.querySelector(".dc-form-montar");
  const selectParticao = elementoCard.querySelector(".dc-select-particao");
  const inputPonto = elementoCard.querySelector(".dc-input-ponto");
  const checkFstab = elementoCard.querySelector(".dc-check-fstab");
  const erroMontar = elementoCard.querySelector(".dc-modal-erro");

  // Modal Partição
  const modalParticao = elementoCard.querySelector(".dc-modal-particao");
  const btnsFecharParticao = elementoCard.querySelectorAll(".dc-fechar-particao");
  const cfgNome = elementoCard.querySelector(".dc-cfg-nome");
  const cfgResumo = elementoCard.querySelector(".dc-cfg-resumo");
  const btnToggleFstab = elementoCard.querySelector(".dc-btn-toggle-fstab");
  const boxFormatar = elementoCard.querySelector(".dc-box-formatar");
  const formFormatar = elementoCard.querySelector(".dc-form-formatar");
  const selectFs = elementoCard.querySelector(".dc-select-fs");
  const inputLabel = elementoCard.querySelector(".dc-input-label");
  const confirmAlvo = elementoCard.querySelector(".dc-confirm-alvo");
  const inputConfirmar = elementoCard.querySelector(".dc-input-confirmar");
  const avisoSistema = elementoCard.querySelector(".dc-cfg-aviso-sistema");
  const erroPart = elementoCard.querySelector(".dc-part-erro");
  const okPart = elementoCard.querySelector(".dc-part-ok");

  // Modal Gerenciar Discos / fstab
  const modalGerenciar = elementoCard.querySelector(".dc-modal-gerenciar");
  const btnGerenciarDiscos = elementoCard.querySelector(".dc-btn-gerenciar-discos");
  const btnsFecharGerenciar = elementoCard.querySelectorAll(".dc-fechar-gerenciar");
  const btnRecarregarFstab = elementoCard.querySelector(".dc-btn-recarregar-fstab");
  const fstabPre = elementoCard.querySelector(".dc-fstab-pre");

  let todasParticoes = [];
  let particaoAtual = null;

  function exibirFeedback(texto, isErro = false) {
    msgFeedback.textContent = texto;
    msgFeedback.classList.remove("oculto", "texto-erro", "texto-sucesso");
    msgFeedback.classList.add(isErro ? "texto-erro" : "texto-sucesso");
    setTimeout(() => msgFeedback.classList.add("oculto"), 6000);
  }

  function limparMsgsModalPart() {
    erroPart.classList.add("oculto");
    okPart.classList.add("oculto");
  }

  function abrirModalParticao(part) {
    particaoAtual = part;
    cfgNome.textContent = `/dev/${part.nome}`;
    const pontoTxt = part.ponto_montagem ? `${tr("dc.montado_em", "Montado em")} ${part.ponto_montagem}` : tr("dc.nao_montado", "Não montado");
    cfgResumo.textContent = `${tr("dc.sys_arquivos", "Sistema de arquivos:")} ${part.fstype || tr("dc.sem_formato", "sem formato")} · ${tr("dc.tamanho_lbl", "Tamanho:")} ${part.tamanho} · ${pontoTxt}`;

    limparMsgsModalPart();
    inputConfirmar.value = "";
    inputLabel.value = "";
    confirmAlvo.textContent = part.nome;

    btnToggleFstab.disabled = part.sistema || (!part.ponto_montagem && !part.no_fstab);
    btnToggleFstab.textContent = part.no_fstab ? tr("dc.btn_remover_fstab", "Remover do fstab") : tr("dc.btn_salvar_fstab", "Salvar no fstab");

    if (part.sistema) {
      boxFormatar.classList.add("oculto");
      avisoSistema.classList.remove("oculto");
    } else {
      boxFormatar.classList.remove("oculto");
      avisoSistema.classList.add("oculto");
    }

    modalParticao.classList.remove("oculto");
  }

  async function executarAcaoRapida(part) {
    if (part.sistema) return;

    if (part.fstype === "swap") {
      const acao = part.swap_ativo ? "off" : "on";
      const res = await Painel.rodarScript(CARD_ID, "swap.sh", {
        PARTICAO: part.nome,
        ACAO: acao
      });
      if (!res.ok) {
        exibirFeedback(res.erro || "Erro ao alternar SWAP.", true);
        return;
      }
      exibirFeedback(res.saida?.trim() || "Status de SWAP atualizado.", false);
      await carregarDados();
      return;
    }

    if (part.ponto_montagem) {
      const res = await Painel.rodarScript(CARD_ID, "desmontar.sh", {
        PARTICAO: part.nome
      });
      if (!res.ok) {
        exibirFeedback(res.erro || "Falha ao desmontar partição.", true);
        return;
      }
      exibirFeedback(res.saida?.trim() || `Partição /dev/${part.nome} desmontada.`, false);
      await carregarDados();
    } else {
      selectParticao.value = part.nome;
      inputPonto.value = `/mnt/${part.nome}`;
      erroMontar.classList.add("oculto");
      modalMontar.classList.remove("oculto");
    }
  }

  async function carregarFstab() {
    fstabPre.textContent = tr("dc.fstab_lendo", "Lendo /etc/fstab...");
    const res = await Painel.rodarScript(CARD_ID, "fstab.sh", { ACAO: "ler" });
    fstabPre.textContent = res.ok ? (res.saida || tr("dc.fstab_vazio", "Arquivo /etc/fstab vazio.")) : (res.erro || tr("dc.fstab_erro", "Erro ao ler /etc/fstab."));
  }

  async function carregarDados() {
    const res = await Painel.rodarScript(CARD_ID, "listar.sh");
    if (!res.ok) {
      exibirFeedback(res.erro || "Erro ao listar discos e partições.", true);
      return;
    }

    let dados = { discos: [], fstab_ativo: true };
    try {
      dados = JSON.parse(res.saida || "{}");
    } catch (_) {
      exibirFeedback("Resposta inválida ao ler discos.", true);
      return;
    }

    const discos = Array.isArray(dados.discos) ? dados.discos : [];
    todasParticoes = [];
    let totalBytesTxt = "";

    discos.forEach((d) => {
      if (!totalBytesTxt && d.tamanho) totalBytesTxt = d.tamanho;
      if (Array.isArray(d.particoes)) {
        d.particoes.forEach((p) => todasParticoes.push(p));
      }
    });

    const qtdDiscos = discos.length;
    const qtdParts = todasParticoes.length;
    resumoHeader.textContent = `${qtdDiscos} ${qtdDiscos === 1 ? tr("dc.disco_sing", "Disco") : tr("dc.disco_plur", "Discos")} · ${qtdParts} ${qtdParts === 1 ? tr("dc.part_sing", "Partição") : tr("dc.part_plur", "Partições")}${qtdDiscos === 1 && totalBytesTxt ? ` · ${totalBytesTxt}` : ""}`;

    const agora = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    rodapeStatus.textContent = `${dados.fstab_ativo ? tr("dc.fstab_ativo", "fstab ativo") : "fstab"} · ${tr("dc.atualizado_as", "Atualizado às")} ${agora}`;

    // Preencher select do modal Montar Partição
    selectParticao.replaceChildren();
    const montaveis = todasParticoes.filter((p) => !p.sistema && p.fstype !== "swap" && !p.ponto_montagem);
    if (montaveis.length === 0) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = tr("dc.nenhuma_part_livre", "Nenhuma partição livre desmontada");
      selectParticao.appendChild(opt);
    } else {
      montaveis.forEach((p) => {
        const opt = document.createElement("option");
        opt.value = p.nome;
        opt.textContent = `/dev/${p.nome} (${p.fstype || tr("dc.sem_formato", "sem formato")} · ${p.tamanho})`;
        selectParticao.appendChild(opt);
      });
    }

    listaDiscos.replaceChildren();
    if (discos.length === 0) {
      msgVazio.classList.remove("oculto");
      return;
    }
    msgVazio.classList.add("oculto");

    for (const disco of discos) {
      const cloneDisco = tplDisco.content.cloneNode(true);
      cloneDisco.querySelector(".dc-disco-caminho").textContent = disco.caminho;
      cloneDisco.querySelector(".dc-disco-modelo").textContent = disco.modelo || "";
      cloneDisco.querySelector(".dc-badge-tamanho").textContent = disco.tamanho || "";

      const contParts = cloneDisco.querySelector(".dc-particoes-lista");
      const parts = Array.isArray(disco.particoes) ? disco.particoes : [];

      for (const part of parts) {
        const clonePart = tplParticao.content.cloneNode(true);
        clonePart.querySelector(".dc-part-nome").textContent = part.nome;
        clonePart.querySelector(".dc-pill-fs").textContent = `${part.fstype || "raw"} · ${part.tamanho}`;

        if (part.sistema) {
          clonePart.querySelector(".dc-pill-sistema").classList.remove("oculto");
        }
        if (part.no_fstab) {
          clonePart.querySelector(".dc-pill-fstab").title = tr("dc.tip_fstab", "Montagem persistente no /etc/fstab");
          clonePart.querySelector(".dc-pill-fstab").classList.remove("oculto");
        }

        const elLinha2 = clonePart.querySelector(".dc-part-linha2");
        const barraFill = clonePart.querySelector(".dc-barra-fill");

        if (part.fstype === "swap") {
          elLinha2.textContent = `[SWAP] · ${part.swap_ativo ? tr("dc.ativo", "Ativo") : tr("dc.inativo", "Inativo")}`;
          barraFill.style.width = part.swap_ativo ? "100%" : "0%";
        } else if (part.ponto_montagem) {
          const rotulo = part.ponto_montagem === "/" ? tr("dc.raiz", "/ (Raiz)") : part.ponto_montagem;
          const pct = Number(part.uso_percentual || 0);
          elLinha2.textContent = `${rotulo} · ${part.usado || "0 B"} ${tr("dc.usado", "usado")} / ${part.tamanho} (${pct}%)`;
          barraFill.style.width = `${Math.min(100, Math.max(0, pct))}%`;
          if (pct >= 90) barraFill.classList.add("critico");
          else if (pct >= 75) barraFill.classList.add("alerta");
        } else {
          elLinha2.textContent = tr("dc.nao_montado", "Não montado");
          barraFill.style.width = "0%";
        }

        const btnRapida = clonePart.querySelector(".dc-btn-acao-rapida");
        if (part.sistema) {
          btnRapida.disabled = true;
          btnRapida.title = tr("dc.tip_sistema", "Partição protegida do sistema");
          btnRapida.textContent = tr("dc.desmontar", "Desmontar");
        } else if (part.fstype === "swap") {
          btnRapida.textContent = part.swap_ativo ? tr("dc.desativar_swap", "Desativar SWAP") : tr("dc.ativar_swap", "Ativar SWAP");
        } else if (part.ponto_montagem) {
          btnRapida.textContent = tr("dc.desmontar", "Desmontar");
        } else {
          btnRapida.textContent = tr("dc.montar", "Montar");
        }
        btnRapida.addEventListener("click", () => executarAcaoRapida(part));

        const btnCfgPart = clonePart.querySelector(".dc-btn-config-part");
        btnCfgPart.title = tr("dc.tip_config_part", "Configurar partição");
        btnCfgPart.addEventListener("click", () => abrirModalParticao(part));
        contParts.appendChild(clonePart);
      }

      listaDiscos.appendChild(cloneDisco);
    }
  }

  btnAtualizar.addEventListener("click", carregarDados);

  btnAbrirMontar.addEventListener("click", () => {
    erroMontar.classList.add("oculto");
    if (selectParticao.value) {
      inputPonto.value = `/mnt/${selectParticao.value}`;
    } else {
      inputPonto.value = "";
    }
    modalMontar.classList.remove("oculto");
  });

  selectParticao.addEventListener("change", () => {
    if (selectParticao.value) {
      inputPonto.value = `/mnt/${selectParticao.value}`;
    }
  });

  btnsFecharMontar.forEach((b) => b.addEventListener("click", () => modalMontar.classList.add("oculto")));

  formMontar.addEventListener("submit", async (e) => {
    e.preventDefault();
    erroMontar.classList.add("oculto");
    const part = selectParticao.value;
    const ponto = inputPonto.value.trim();
    if (!part) {
      erroMontar.textContent = "Selecione uma partição livre para montar.";
      erroMontar.classList.remove("oculto");
      return;
    }
    const res = await Painel.rodarScript(CARD_ID, "montar.sh", {
      PARTICAO: part,
      PONTO: ponto,
      FSTAB: checkFstab.checked ? "1" : "0"
    });
    if (!res.ok) {
      erroMontar.textContent = res.erro || "Erro ao montar partição.";
      erroMontar.classList.remove("oculto");
      return;
    }
    modalMontar.classList.add("oculto");
    exibirFeedback(res.saida?.trim() || "Partição montada com sucesso.", false);
    await carregarDados();
  });

  btnsFecharParticao.forEach((b) => b.addEventListener("click", () => {
    modalParticao.classList.add("oculto");
    particaoAtual = null;
  }));

  btnToggleFstab.addEventListener("click", async () => {
    if (!particaoAtual) return;
    limparMsgsModalPart();
    const acao = particaoAtual.no_fstab ? "remover" : "adicionar";
    const res = await Painel.rodarScript(CARD_ID, "fstab.sh", {
      ACAO: acao,
      PARTICAO: particaoAtual.nome,
      PONTO: particaoAtual.ponto_montagem || `/mnt/${particaoAtual.nome}`
    });
    if (!res.ok) {
      erroPart.textContent = res.erro || "Erro ao atualizar /etc/fstab.";
      erroPart.classList.remove("oculto");
      return;
    }
    okPart.textContent = res.saida?.trim() || "Arquivo /etc/fstab atualizado.";
    okPart.classList.remove("oculto");
    await carregarDados();
  });

  formFormatar.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!particaoAtual) return;
    limparMsgsModalPart();

    if (inputConfirmar.value.trim() !== particaoAtual.nome) {
      erroPart.textContent = `Digite exatamente '${particaoAtual.nome}' para confirmar a formatação.`;
      erroPart.classList.remove("oculto");
      return;
    }

    const res = await Painel.rodarScript(CARD_ID, "formatar.sh", {
      PARTICAO: particaoAtual.nome,
      FSTYPE: selectFs.value,
      LABEL: inputLabel.value.trim()
    });
    if (!res.ok) {
      erroPart.textContent = res.erro || "Falha ao formatar partição.";
      erroPart.classList.remove("oculto");
      return;
    }
    modalParticao.classList.add("oculto");
    exibirFeedback(res.saida?.trim() || `Partição /dev/${particaoAtual.nome} formatada.`, false);
    await carregarDados();
  });

  btnGerenciarDiscos.addEventListener("click", async () => {
    modalGerenciar.classList.remove("oculto");
    await carregarFstab();
  });

  btnRecarregarFstab.addEventListener("click", carregarFstab);
  btnsFecharGerenciar.forEach((b) => b.addEventListener("click", () => modalGerenciar.classList.add("oculto")));

  await carregarDados();
}
