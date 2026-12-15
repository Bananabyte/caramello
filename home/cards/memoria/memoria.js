// ==========================================================================
// Card Nativo: Memória (RAM & Swap) — Lógica Isolada
// ==========================================================================

function formatarTamanhoMB(mb) {
  const valor = Number(mb || 0);
  if (valor >= 1024) {
    return `${(valor / 1024).toFixed(2)} GB`;
  }
  return `${valor.toFixed(0)} MB`;
}

export async function iniciarCard(elementoCard, Painel) {
  const badgeUso = elementoCard.querySelector(".mem-badge-uso");
  const elResumo = elementoCard.querySelector(".mem-resumo-texto");
  const progresso = elementoCard.querySelector(".mem-progresso");
  const elCache = elementoCard.querySelector(".mem-val-cache");
  const elSwap = elementoCard.querySelector(".mem-val-swap");
  const tabela = elementoCard.querySelector(".mem-tabela");
  const tbodyProcessos = elementoCard.querySelector(".mem-lista-processos");
  const msgVazio = elementoCard.querySelector(".mem-sem-processos");
  const tplProcesso = elementoCard.querySelector(".tpl-mem-processo");

  let intervalo = null;

  async function atualizar() {
    if (!document.body.contains(elementoCard)) {
      if (intervalo) clearInterval(intervalo);
      return;
    }

    try {
      const dados = await Painel.fetchAPI("/api/cards/memoria");
      const uso = Number(dados.uso_percent || 0);

      badgeUso.textContent = `${uso.toFixed(1)}%`;
      elResumo.textContent = `${formatarTamanhoMB(dados.usada_mb)} ${window.Painel?.t?.('mem.usados_de', 'usados de') || 'usados de'} ${formatarTamanhoMB(dados.total_mb)} (${formatarTamanhoMB(dados.disponivel_mb)} ${window.Painel?.t?.('mem.livres', 'livres') || 'livres'})`;
      elCache.textContent = formatarTamanhoMB(dados.cache_mb);

      if (Number(dados.swap_total_mb || 0) > 0) {
        elSwap.textContent = `${formatarTamanhoMB(dados.swap_usada_mb)} / ${formatarTamanhoMB(dados.swap_total_mb)}`;
      } else {
        elSwap.textContent = "Desativado";
      }

      progresso.value = Math.min(100, Math.max(0, uso));
      progresso.classList.remove("nivel-alerta", "nivel-critico");
      badgeUso.classList.remove("badge-success", "badge-warning", "badge-danger");

      if (uso >= 85) {
        progresso.classList.add("nivel-critico");
        badgeUso.classList.add("badge-danger");
      } else if (uso >= 70) {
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
          tdNome.title = `${proc.nome} (PID ${proc.pid})`;
          clone.querySelector(".proc-mem-mb").textContent = formatarTamanhoMB(proc.rss_mb);
          clone.querySelector(".proc-mem-pct").textContent = `${Number(proc.percent).toFixed(1)}%`;
          tbodyProcessos.appendChild(clone);
        }
      } else {
        tabela.classList.add("oculto");
        msgVazio.classList.remove("oculto");
      }
    } catch (err) {
      console.error("Erro ao atualizar card Memória:", err);
    }
  }

  await atualizar();
  intervalo = setInterval(atualizar, 3000);
}
