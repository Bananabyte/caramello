// ==========================================================================
// Meu Painel v1.0.0 — Lógica Isolada do Terminal Web
// Premissa: Zero HTML em strings, zero style inline, uso estrito de <template>
// ==========================================================================

const historicoComandos = [];
let indiceHistorico = -1;
let diretorioAtual = "/root";

export function iniciarTerminal() {
  const modal = document.getElementById("modal-terminal");
  const form = document.getElementById("form-terminal");
  const input = document.getElementById("input-comando-terminal");
  const saida = document.getElementById("terminal-saida");
  const btnLimpar = document.getElementById("btn-limpar-terminal");

  if (!modal || !form || !input || !saida) return;

  // Fechar modal pelos botões dedicados ou tecla Escape
  modal.querySelectorAll("[data-fechar-terminal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      modal.classList.add("oculto");
    });
  });

  document.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape" && !modal.classList.contains("oculto")) {
      modal.classList.add("oculto");
    }
  });

  // Limpar saída do terminal
  btnLimpar?.addEventListener("click", () => {
    saida.replaceChildren();
  });

  // Navegação no histórico de comandos com setas para cima/baixo
  input.addEventListener("keydown", (evento) => {
    if (evento.key === "ArrowUp") {
      if (historicoComandos.length === 0) return;
      evento.preventDefault();
      if (indiceHistorico < historicoComandos.length - 1) {
        indiceHistorico++;
      }
      input.value = historicoComandos[historicoComandos.length - 1 - indiceHistorico];
    } else if (evento.key === "ArrowDown") {
      if (historicoComandos.length === 0) return;
      evento.preventDefault();
      if (indiceHistorico > 0) {
        indiceHistorico--;
        input.value = historicoComandos[historicoComandos.length - 1 - indiceHistorico];
      } else {
        indiceHistorico = -1;
        input.value = "";
      }
    }
  });

  // Escuta evento global disparado por outros cards (ex: instalar dependência ausente)
  document.addEventListener("painel:abrir-terminal", (evento) => {
    const comandoInicial = evento.detail?.comando || "";
    modal.classList.remove("oculto");
    if (comandoInicial) {
      input.value = comandoInicial;
    }
    input.focus();
  });

  // Submissão de comando
  form.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const comando = input.value.trim();
    if (!comando) return;

    if (comando === "clear") {
      saida.replaceChildren();
      input.value = "";
      return;
    }

    historicoComandos.push(comando);
    indiceHistorico = -1;
    input.value = "";

    await executarComandoNoServidor(comando);
  });
}

async function executarComandoNoServidor(comando) {
  const saida = document.getElementById("terminal-saida");
  const template = document.getElementById("tpl-terminal-entrada");
  const input = document.getElementById("input-comando-terminal");
  const btnExec = document.getElementById("btn-executar-terminal");
  const badgeCwd = document.getElementById("terminal-cwd");

  if (!saida || !template) return;

  const clone = template.content.cloneNode(true);
  const textoCmd = clone.querySelector(".terminal-texto-comando");
  const outputEl = clone.querySelector(".terminal-output");

  textoCmd.textContent = comando;
  outputEl.textContent = "Executando...";
  saida.appendChild(clone);
  saida.scrollTop = saida.scrollHeight;

  if (input) input.disabled = true;
  if (btnExec) btnExec.disabled = true;

  try {
    const res = await window.Painel.fetchAPI("/api/terminal/exec", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        comando,
        cwd: diretorioAtual,
      }),
    });

    if (res.cwd) {
      diretorioAtual = res.cwd;
      if (badgeCwd) badgeCwd.textContent = diretorioAtual;
    }

    if (res.ok) {
      outputEl.classList.add("terminal-sucesso");
      outputEl.textContent = res.saida || "(Comando concluído sem saída)";
    } else {
      outputEl.classList.add("terminal-erro");
      outputEl.textContent = res.erro || res.saida || "Erro ao executar comando.";
    }
  } catch (err) {
    outputEl.classList.add("terminal-erro");
    outputEl.textContent = "Falha de comunicação com o servidor.";
  } finally {
    if (input) {
      input.disabled = false;
      input.focus();
    }
    if (btnExec) btnExec.disabled = false;
    saida.scrollTop = saida.scrollHeight;
  }
}
