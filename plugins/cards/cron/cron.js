export async function iniciarCard(elementoCard, Painel) {
  const CARD_ID = "cron";
  const tr = (k, fb) => window.Painel?.t?.(k, fb) || fb;

  const bannerDep = elementoCard.querySelector(".cr-banner-dep");
  const msgDep = elementoCard.querySelector(".cr-msg-dep");
  const btnInstalarDep = elementoCard.querySelector(".cr-btn-instalar-dep");
  const conteudo = elementoCard.querySelector(".cr-conteudo");

  const badgeAtivas = elementoCard.querySelector(".cr-cont-ativas");
  const badgePausadas = elementoCard.querySelector(".cr-cont-pausadas");
  const tbody = elementoCard.querySelector(".cr-lista");
  const msgVazio = elementoCard.querySelector(".cr-vazio");
  const tplLinha = elementoCard.querySelector(".tpl-cr-linha");

  const btnNovaTarefa = elementoCard.querySelector(".cr-btn-nova-tarefa");
  const btnAtualizar = elementoCard.querySelector(".cr-btn-atualizar");

  // Modal
  const modal = elementoCard.querySelector(".cr-modal");
  const modalTitulo = elementoCard.querySelector(".cr-modal-titulo");
  const selPreset = elementoCard.querySelector(".cr-sel-preset");
  const inpAgenda = elementoCard.querySelector(".cr-inp-agenda");
  const inpComando = elementoCard.querySelector(".cr-inp-comando");
  const inpDesc = elementoCard.querySelector(".cr-inp-desc");
  const modalErro = elementoCard.querySelector(".cr-modal-erro");
  const btnSalvar = elementoCard.querySelector(".cr-btn-salvar");
  const btnFecharModal = elementoCard.querySelector(".cr-btn-fechar-modal");
  const btnFecharRodape = elementoCard.querySelector(".cr-btn-fechar-rodape");

  let indiceEdicao = -1;

  function textoParaBase64(texto) {
    const bytes = new TextEncoder().encode(texto);
    let bin = "";
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin);
  }

  async function carregarDados() {
    const res = await Painel.rodarScript(CARD_ID, "listar.sh");
    if (!res.ok) return;

    let dados = { instalado: false, tarefas: [] };
    try {
      dados = JSON.parse(res.saida || "{}");
    } catch (_) {
      dados = { instalado: false, tarefas: [] };
    }

    if (!dados.instalado) {
      msgDep.textContent = tr("cr.sem_cron", "O serviço cron/crontab não está instalado neste servidor.");
      bannerDep.classList.remove("oculto");
      conteudo.classList.add("oculto");
      return;
    }

    bannerDep.classList.add("oculto");
    conteudo.classList.remove("oculto");

    const tarefas = Array.isArray(dados.tarefas) ? dados.tarefas : [];
    let ativas = 0;
    let pausadas = 0;
    tbody.replaceChildren();

    if (tarefas.length === 0) {
      msgVazio.classList.remove("oculto");
      badgeAtivas.textContent = `0 ${tr("cr.ativa_p", "ativas")}`;
      badgePausadas.textContent = `0 ${tr("cr.pausada_p", "pausadas")}`;
      return;
    }
    msgVazio.classList.add("oculto");

    for (const t of tarefas) {
      if (t.ativo) ativas++;
      else pausadas++;

      const clone = tplLinha.content.cloneNode(true);
      const dot = clone.querySelector(".cr-dot");
      dot.classList.add(t.ativo ? "ativo" : "pausado");
      dot.title = t.ativo ? tr("cr.status_ativa", "Ativa") : tr("cr.status_pausada", "Pausada");

      const celAgenda = clone.querySelector(".cr-cel-agenda");
      celAgenda.textContent = t.agenda;
      celAgenda.title = t.agenda;

      const celComando = clone.querySelector(".cr-cel-comando");
      celComando.textContent = t.comando;
      celComando.title = t.comando;

      const celDesc = clone.querySelector(".cr-cel-desc");
      celDesc.textContent = t.descricao || "—";
      celDesc.title = t.descricao || "";

      const btnAlternar = clone.querySelector(".cr-btn-alternar");
      const iconeAlt = btnAlternar.querySelector("i");
      if (t.ativo) {
        iconeAlt.className = "fa-solid fa-pause";
        btnAlternar.title = tr("cr.tip_pausar", "Pausar tarefa");
      } else {
        iconeAlt.className = "fa-solid fa-play";
        btnAlternar.title = tr("cr.tip_ativar", "Ativar tarefa");
      }

      btnAlternar.addEventListener("click", async () => {
        await Painel.rodarScript(CARD_ID, "alternar.sh", {
          INDICE: String(t.indice)
        });
        await carregarDados();
      });

      clone.querySelector(".cr-btn-editar").addEventListener("click", () => {
        abrirModal(t);
      });

      clone.querySelector(".cr-btn-remover").addEventListener("click", async () => {
        if (confirm(`${tr("cr.confirm_remover", "Remover a tarefa agendada")} "${t.comando}"?`)) {
          await Painel.rodarScript(CARD_ID, "remover.sh", {
            INDICE: String(t.indice)
          });
          await carregarDados();
        }
      });

      tbody.appendChild(clone);
    }

    badgeAtivas.textContent = `${ativas} ${ativas === 1 ? tr("cr.ativa_s", "ativa") : tr("cr.ativa_p", "ativas")}`;
    badgePausadas.textContent = `${pausadas} ${pausadas === 1 ? tr("cr.pausada_s", "pausada") : tr("cr.pausada_p", "pausadas")}`;
  }

  function abrirModal(tarefa = null) {
    modalErro.classList.add("oculto");
    if (tarefa) {
      indiceEdicao = tarefa.indice;
      modalTitulo.textContent = tr("cr.modal_editar", "Editar Tarefa Agendada");
      inpAgenda.value = tarefa.agenda;
      inpComando.value = tarefa.comando;
      inpDesc.value = tarefa.descricao || "";
      selPreset.value = "custom";
    } else {
      indiceEdicao = -1;
      modalTitulo.textContent = tr("cr.modal_nova", "Nova Tarefa Agendada");
      selPreset.value = "0 3 * * *";
      inpAgenda.value = "0 3 * * *";
      inpComando.value = "";
      inpDesc.value = "";
    }
    modal.classList.remove("oculto");
  }

  function fecharModal() {
    modal.classList.add("oculto");
    indiceEdicao = -1;
  }

  async function salvarTarefa() {
    const agenda = inpAgenda.value.trim();
    const comando = inpComando.value.trim();
    const descricao = inpDesc.value.trim();

    if (!agenda || !comando) {
      modalErro.textContent = tr("cr.erro_campos", "Preencha a expressão de agendamento e o comando shell.");
      modalErro.classList.remove("oculto");
      return;
    }

    btnSalvar.disabled = true;
    const res = await Painel.rodarScript(CARD_ID, "salvar.sh", {
      INDICE: String(indiceEdicao),
      AGENDA_B64: textoParaBase64(agenda),
      COMANDO_B64: textoParaBase64(comando),
      DESC_B64: textoParaBase64(descricao)
    });
    btnSalvar.disabled = false;

    if (!res.ok) {
      modalErro.textContent = res.erro || tr("cr.erro_salvar", "Erro ao salvar tarefa no crontab.");
      modalErro.classList.remove("oculto");
      return;
    }

    fecharModal();
    await carregarDados();
  }

  selPreset.addEventListener("change", () => {
    if (selPreset.value !== "custom") {
      inpAgenda.value = selPreset.value;
    }
  });

  btnInstalarDep.addEventListener("click", () => {
    Painel.abrirTerminalComComando(
      "DEBIAN_FRONTEND=noninteractive apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y cron && systemctl enable --now cron"
    );
  });

  btnNovaTarefa.addEventListener("click", () => abrirModal(null));
  btnFecharModal.addEventListener("click", fecharModal);
  btnFecharRodape.addEventListener("click", fecharModal);
  btnSalvar.addEventListener("click", salvarTarefa);
  btnAtualizar.addEventListener("click", carregarDados);

  await carregarDados();
}
