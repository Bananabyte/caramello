// ==========================================================================
// Card Nativo: Logs do Sistema (Journal SSE) — Lógica Isolada
// ==========================================================================

const MAX_LINHAS_LOG = 200;

export async function iniciarCard(elementoCard, Painel) {
  const badgeStatus = elementoCard.querySelector(".logs-badge-status");
  const selectPrioridade = elementoCard.querySelector(".logs-select-prioridade");
  const btnPausar = elementoCard.querySelector(".logs-btn-pausar");
  const iconePausar = btnPausar.querySelector("i");
  const btnLimpar = elementoCard.querySelector(".logs-btn-limpar");
  const btnColapsar = elementoCard.querySelector(".logs-btn-colapsar");
  const iconeColapsar = btnColapsar.querySelector("i");
  const consoleLogs = elementoCard.querySelector(".logs-console");
  const tplLinha = elementoCard.querySelector(".tpl-log-linha");

  let fonteEventos = null;
  let pausado = false;

  function conectarStream() {
    fecharStream();
    if (!document.body.contains(elementoCard)) return;

    const prioridade = selectPrioridade.value || "6";
    const url = `/api/cards/logs/stream?prioridade=${encodeURIComponent(prioridade)}`;

    fonteEventos = new EventSource(url);

    fonteEventos.onopen = () => {
      if (!pausado) {
        badgeStatus.textContent = "Ao vivo";
        badgeStatus.classList.remove("badge-warning", "badge-danger");
        badgeStatus.classList.add("badge-success");
      }
    };

    fonteEventos.onmessage = (evento) => {
      if (pausado) return;
      try {
        const item = JSON.parse(evento.data);
        adicionarLinha(item);
      } catch (_) {
        // Ignora frame malformado
      }
    };

    fonteEventos.onerror = () => {
      if (!pausado) {
        badgeStatus.textContent = "Reconectando...";
        badgeStatus.classList.remove("badge-success");
        badgeStatus.classList.add("badge-warning");
      }
    };
  }

  function fecharStream() {
    if (fonteEventos) {
      fonteEventos.close();
      fonteEventos = null;
    }
  }

  function adicionarLinha(item) {
    const estavaNoFim =
      consoleLogs.scrollHeight - consoleLogs.scrollTop - consoleLogs.clientHeight < 40;

    const clone = tplLinha.content.cloneNode(true);
    const linhaEl = clone.querySelector(".log-linha");
    const elHora = clone.querySelector(".log-hora");
    const elUnidade = clone.querySelector(".log-unidade");
    const elMsg = clone.querySelector(".log-msg");

    if (item.nivel === "erro") {
      linhaEl.classList.add("nivel-erro");
    } else if (item.nivel === "alerta") {
      linhaEl.classList.add("nivel-alerta");
    }

    elHora.textContent = item.timestamp || "";
    elUnidade.textContent = `[${item.unidade || "sys"}]`;
    elUnidade.title = item.unidade || "";
    elMsg.textContent = item.mensagem || "";

    consoleLogs.appendChild(clone);

    while (consoleLogs.childElementCount > MAX_LINHAS_LOG) {
      consoleLogs.removeChild(consoleLogs.firstElementChild);
    }

    if (estavaNoFim) {
      consoleLogs.scrollTop = consoleLogs.scrollHeight;
    }
  }

  selectPrioridade.addEventListener("change", () => {
    consoleLogs.replaceChildren();
    conectarStream();
  });

  btnPausar.addEventListener("click", () => {
    pausado = !pausado;
    iconePausar.className = pausado ? "fa-solid fa-play" : "fa-solid fa-pause";
    badgeStatus.textContent = pausado ? "Pausado" : "Ao vivo";
    badgeStatus.classList.remove("badge-success", "badge-warning");
    badgeStatus.classList.add(pausado ? "badge-warning" : "badge-success");
  });

  btnLimpar.addEventListener("click", () => {
    consoleLogs.replaceChildren();
  });

  btnColapsar.addEventListener("click", () => {
    const colapsado = elementoCard.classList.toggle("colapsado");
    iconeColapsar.className = colapsado ? "fa-solid fa-chevron-down" : "fa-solid fa-chevron-up";
  });

  // Observa remoção do card do DOM para encerrar o SSE limpo
  const observer = new MutationObserver(() => {
    if (!document.body.contains(elementoCard)) {
      fecharStream();
      observer.disconnect();
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });

  conectarStream();
}
