// ==========================================================================
// Card Nativo: Processador (CPU) — Lógica Isolada
// ==========================================================================

export async function iniciarCard(elementoCard, Painel) {
  const badgeUso = elementoCard.querySelector(".cpu-badge-uso");
  const elModelo = elementoCard.querySelector(".cpu-modelo");
  const progresso = elementoCard.querySelector(".cpu-progresso");
  const elHw = elementoCard.querySelector(".cpu-val-hw");
  const elLoad = elementoCard.querySelector(".cpu-val-load");
  const tabela = elementoCard.querySelector(".cpu-tabela");
  const tbodyProcessos = elementoCard.querySelector(".cpu-lista-processos");
  const msgVazio = elementoCard.querySelector(".cpu-sem-processos");
  const tplProcesso = elementoCard.querySelector(".tpl-cpu-processo");

  let intervalo = null;

  async function atualizar() {
    if (!document.body.contains(elementoCard)) {
      if (intervalo) clearInterval(intervalo);
      return;
    }

    try {
      const dados = await Painel.fetchAPI("/api/cards/cpu");
      const uso = Number(dados.uso_percent || 0);
      const info = dados.info || {};

      badgeUso.textContent = `${uso.toFixed(1)}%`;
      elModelo.textContent = info.modelo || "Processador Virtualizado";
      elModelo.title = info.modelo || "";
      elHw.textContent = `${info.clock || "N/A"} | ${info.nucleos || 1}C/${info.threads || 1}T`;
      elLoad.textContent = `${dados.load_1} / ${dados.load_5} / ${dados.load_15}`;

      progresso.value = Math.min(100, Math.max(0, uso));
      progresso.classList.remove("nivel-alerta", "nivel-critico");
      badgeUso.classList.remove("badge-success", "badge-warning", "badge-danger");

      if (uso >= 85) {
        progresso.classList.add("nivel-critico");
        badgeUso.classList.add("badge-danger");
      } else if (uso >= 60) {
        progresso.classList.add("nivel-alerta");
        badgeUso.classList.add("badge-warning");
      } else {
        badgeUso.classList.add("badge-success");
      }

      const procs = dados.processos || [];
      tbodyProcessos.replaceChildren();

      if (procs.length > 0) {
        tabela.classList.remove("oculto");
        msgVazio.classList.add("oculto");

        for (const proc of procs) {
          const clone = tplProcesso.content.cloneNode(true);
          const tdNome = clone.querySelector(".proc-nome");
          tdNome.textContent = proc.nome;
          tdNome.title = proc.nome;
          clone.querySelector(".proc-pid").textContent = proc.pid;
          clone.querySelector(".proc-cpu").textContent = `${Number(proc.cpu).toFixed(2)}%`;
          tbodyProcessos.appendChild(clone);
        }
      } else {
        tabela.classList.add("oculto");
        msgVazio.classList.remove("oculto");
      }
    } catch (err) {
      console.error("Erro ao atualizar card CPU:", err);
    }
  }

  await atualizar();
  intervalo = setInterval(atualizar, 2000);
}
