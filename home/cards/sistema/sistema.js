// ==========================================================================
// Card Nativo: Sistema & Hardware — Lógica Isolada
// ==========================================================================

export async function iniciarCard(elementoCard, Painel) {
  const tr = (k, fb) => window.Painel?.t?.(k, fb) || fb;
  const traduzirAmbiente = (amb) => {
    if (!amb) return "Linux";
    return amb
      .replace(/^Virtualizado/, tr("sis.amb_virt", "Virtualizado"))
      .replace(/^Hardware Físico$/, tr("sis.amb_hw_fisico", "Hardware Físico"))
      .replace(/^Físico/, tr("sis.amb_fisico", "Físico"));
  };
  const badgeTemp = elementoCard.querySelector(".sis-badge-temp");
  const elHostname = elementoCard.querySelector(".sis-val-hostname");
  const elSO = elementoCard.querySelector(".sis-val-so");
  const elKernel = elementoCard.querySelector(".sis-val-kernel");
  const elAmbiente = elementoCard.querySelector(".sis-val-ambiente");
  const elUptime = elementoCard.querySelector(".sis-val-uptime");
  const listaSensores = elementoCard.querySelector(".sis-lista-sensores");
  const msgSemSensores = elementoCard.querySelector(".sis-sem-sensores");
  const tplSensor = elementoCard.querySelector(".tpl-sis-sensor");

  // Elementos do Modal Gerenciar
  const btnGerenciar = elementoCard.querySelector(".sis-btn-gerenciar");
  const modalGerenciar = elementoCard.querySelector(".sis-modal-gerenciar");
  const btnsFecharModal = elementoCard.querySelectorAll(".sis-btn-fechar-modal");
  const formIdentidade = elementoCard.querySelector(".sis-form-identidade");
  const inputHostname = elementoCard.querySelector(".sis-input-hostname");
  const inputWorkgroup = elementoCard.querySelector(".sis-input-workgroup");
  const avisoSamba = elementoCard.querySelector(".sis-aviso-samba");
  const feedbackIdentidade = elementoCard.querySelector(".sis-feedback-identidade");
  const btnSalvarIdentidade = elementoCard.querySelector(".sis-btn-salvar-identidade");
  const btnAptCheck = elementoCard.querySelector(".sis-btn-apt-check");
  const btnAptUpgrade = elementoCard.querySelector(".sis-btn-apt-upgrade");

  let ultimoEstado = null;
  let intervalo = null;

  async function atualizar() {
    if (!document.body.contains(elementoCard)) {
      if (intervalo) clearInterval(intervalo);
      return;
    }

    try {
      const dados = await Painel.fetchAPI("/api/cards/sistema");
      ultimoEstado = dados;

      const textoHostWG = dados.samba_ativo && dados.workgroup
        ? `${dados.hostname} (${dados.workgroup})`
        : (dados.hostname || "-");

      elHostname.textContent = textoHostWG;
      elHostname.title = textoHostWG;
      elSO.textContent = dados.so || "Linux";
      elSO.title = dados.so || "";
      elKernel.textContent = `${dados.kernel || "N/A"} (${dados.arquitetura || ""})`;
      elKernel.title = elKernel.textContent;
      elAmbiente.textContent = traduzirAmbiente(dados.ambiente);
      elAmbiente.title = traduzirAmbiente(dados.ambiente);
      elUptime.textContent = dados.uptime || "N/A";

      const graus = Number(dados.temp_graus || 0);
      badgeTemp.textContent = dados.temperatura || "N/A";
      badgeTemp.classList.remove("badge-muted", "badge-success", "badge-warning", "badge-danger");

      if (graus <= 0) {
        badgeTemp.classList.add("badge-muted");
      } else if (graus >= 80) {
        badgeTemp.classList.add("badge-danger");
      } else if (graus >= 65) {
        badgeTemp.classList.add("badge-warning");
      } else {
        badgeTemp.classList.add("badge-success");
      }

      const sensores = dados.sensores || [];
      listaSensores.replaceChildren();

      if (sensores.length > 0) {
        listaSensores.classList.remove("oculto");
        msgSemSensores.classList.add("oculto");

        for (const s of sensores.slice(0, 6)) {
          const clone = tplSensor.content.cloneNode(true);
          clone.querySelector(".sensor-nome").textContent = s.nome;
          clone.querySelector(".sensor-graus").textContent = `${Number(s.graus).toFixed(1)} °C`;
          listaSensores.appendChild(clone);
        }
      } else {
        listaSensores.classList.add("oculto");
        msgSemSensores.classList.remove("oculto");
      }
    } catch (err) {
      console.error("Erro ao atualizar card Sistema:", err);
    }
  }

  // Eventos do Modal Gerenciar
  btnGerenciar.addEventListener("click", () => {
    feedbackIdentidade.classList.add("oculto");
    if (ultimoEstado) {
      inputHostname.value = ultimoEstado.hostname || "";
      inputWorkgroup.value = ultimoEstado.workgroup || "WORKGROUP";
      if (ultimoEstado.samba_ativo) {
        inputWorkgroup.disabled = false;
        avisoSamba.classList.add("oculto");
      } else {
        inputWorkgroup.disabled = true;
        avisoSamba.classList.remove("oculto");
      }
    }
    modalGerenciar.classList.remove("oculto");
  });

  btnsFecharModal.forEach((btn) => {
    btn.addEventListener("click", () => {
      modalGerenciar.classList.add("oculto");
    });
  });

  formIdentidade.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    feedbackIdentidade.classList.add("oculto");
    btnSalvarIdentidade.disabled = true;

    try {
      const resp = await Painel.fetchAPI("/api/cards/sistema/identidade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hostname: inputHostname.value.trim(),
          workgroup: inputWorkgroup.disabled ? "" : inputWorkgroup.value.trim(),
        }),
      });

      feedbackIdentidade.classList.remove("oculto", "texto-erro", "texto-sucesso");
      if (!resp.ok) {
        feedbackIdentidade.classList.add("texto-erro");
        feedbackIdentidade.textContent = resp.erro || tr("sis.erro_id", "Falha ao atualizar identidade.");
        return;
      }

      feedbackIdentidade.classList.add("texto-sucesso");
      feedbackIdentidade.textContent = resp.mensagem || tr("sis.ok_id", "Identidade atualizada!");
      await atualizar();
    } catch (err) {
      feedbackIdentidade.classList.remove("oculto");
      feedbackIdentidade.classList.add("texto-erro");
      feedbackIdentidade.textContent = tr("sis.erro_comm", "Erro de comunicação com o servidor.");
    } finally {
      btnSalvarIdentidade.disabled = false;
    }
  });

  btnAptCheck.addEventListener("click", () => {
    modalGerenciar.classList.add("oculto");
    Painel.abrirTerminalComComando("apt update && apt list --upgradable");
  });

  btnAptUpgrade.addEventListener("click", () => {
    modalGerenciar.classList.add("oculto");
    Painel.abrirTerminalComComando("DEBIAN_FRONTEND=noninteractive apt update && DEBIAN_FRONTEND=noninteractive apt upgrade -y");
  });

  await atualizar();
  intervalo = setInterval(atualizar, 5000);
}
