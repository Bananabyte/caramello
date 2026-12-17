export async function iniciarCard(elementoCard, Painel) {
  const CARD_ID = "assistente-ia";
  const tr = (k, fb) => window.Painel?.t?.(k, fb) || fb;

  const lblProvedor = elementoCard.querySelector(".ai-provedor-atual");
  const boxMensagens = elementoCard.querySelector(".ai-mensagens");
  const formChat = elementoCard.querySelector(".ai-form-chat");
  const inputPergunta = elementoCard.querySelector(".ai-input-pergunta");
  const btnEnviar = elementoCard.querySelector(".ai-btn-enviar");
  const btnLimpar = elementoCard.querySelector(".ai-btn-limpar");
  const btnConfig = elementoCard.querySelector(".ai-btn-config");
  const chips = elementoCard.querySelectorAll(".ai-chip");

  const modalConfig = elementoCard.querySelector(".ai-modal-config");
  const formConfig = elementoCard.querySelector(".ai-form-config");
  const btnsFecharConfig = elementoCard.querySelectorAll(".ai-fechar-config");
  const selectProvedor = elementoCard.querySelector(".ai-select-provedor");
  const grupoEndpoint = elementoCard.querySelector(".ai-grupo-endpoint");
  const inputEndpoint = elementoCard.querySelector(".ai-input-endpoint");
  const inputModelo = elementoCard.querySelector(".ai-input-modelo");
  const grupoApikey = elementoCard.querySelector(".ai-grupo-apikey");
  const inputApikey = elementoCard.querySelector(".ai-input-apikey");

  const DEFAULTS = {
    ollama: {
      nome: "Ollama Local",
      endpoint: "http://127.0.0.1:11434",
      modelo: "qwen2.5:1.5b"
    },
    gemini: {
      nome: "Google Gemini",
      endpoint: "https://generativelanguage.googleapis.com",
      modelo: "gemini-3-flash-preview"
    },
    openai_compat: {
      get nome() { return tr("ai.prov_compat", "API Compatível"); },
      endpoint: "https://api.groq.com/openai/v1",
      modelo: "llama-3.3-70b-versatile"
    }
  };

  let cfg = {
    provedor: "ollama",
    endpoint: DEFAULTS.ollama.endpoint,
    modelo: DEFAULTS.ollama.modelo,
    tem_apikey: false
  };

  async function carregarConfigBackend() {
    try {
      const res = await Painel.fetchAPI("/api/ia/config");
      if (res && res.ok) {
        cfg = {
          provedor: res.provedor || "ollama",
          endpoint: res.endpoint || DEFAULTS.ollama.endpoint,
          modelo: res.modelo || DEFAULTS.ollama.modelo,
          tem_apikey: !!res.tem_apikey
        };
      }
    } catch (_) {}
    atualizarSubtitulo();
  }

  function atualizarSubtitulo() {
    const info = DEFAULTS[cfg.provedor] || DEFAULTS.ollama;
    lblProvedor.textContent = `${info.nome} (${cfg.modelo})`;
  }

  function atualizarCamposModal() {
    const p = selectProvedor.value;
    grupoApikey.classList.toggle("oculto", p === "ollama");
    grupoEndpoint.classList.toggle("oculto", p === "gemini");
    if (p !== "ollama") {
      inputApikey.value = "";
      inputApikey.placeholder = cfg.tem_apikey
        ? tr("ai.ph_apikey_salva", "Chave salva no cofre (deixe em branco para manter)")
        : tr("ai.ph_apikey", "Cole sua API Key aqui");
    }
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function formatarTextoInline(txt) {
    let html = escapeHtml(txt);
    html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
    return html;
  }

  function renderizarConteudoBot(container, texto) {
    const regexBloco = new RegExp("```([a-zA-Z0-9_-]*)\\n([\\s\\S]*?)```", "g");
    let ultimoIndice = 0;
    let match;

    while ((match = regexBloco.exec(texto)) !== null) {
      const antes = texto.slice(ultimoIndice, match.index).trim();
      if (antes) {
        for (const linha of antes.split("\n")) {
          if (linha.trim()) {
            const p = document.createElement("p");
            p.innerHTML = formatarTextoInline(linha);
            container.appendChild(p);
          }
        }
      }

      const lang = match[1] || "bash";
      const codigo = match[2].trim();

      const wrap = document.createElement("div");
      wrap.className = "ai-code-wrap";

      const topo = document.createElement("div");
      topo.className = "ai-code-topo";
      const lblLang = document.createElement("span");
      lblLang.textContent = lang;

      const acoes = document.createElement("div");
      acoes.className = "ai-code-acoes";

      const btnCopiar = document.createElement("button");
      btnCopiar.type = "button";
      btnCopiar.className = "ai-code-btn";
      btnCopiar.textContent = tr("ai.btn_copiar", "Copiar");
      btnCopiar.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(codigo);
          btnCopiar.textContent = tr("ai.btn_copiado", "Copiado!");
          setTimeout(() => (btnCopiar.textContent = tr("ai.btn_copiar", "Copiar")), 2000);
        } catch (_) {}
      });

      const btnTerm = document.createElement("button");
      btnTerm.type = "button";
      btnTerm.className = "ai-code-btn";
      btnTerm.textContent = tr("ai.btn_terminal", "Terminal");
      btnTerm.addEventListener("click", () => {
        if (typeof Painel.abrirTerminalComComando === "function") {
          Painel.abrirTerminalComComando(codigo.replace(/\n+/g, " && "));
        }
      });

      acoes.appendChild(btnCopiar);
      acoes.appendChild(btnTerm);
      topo.appendChild(lblLang);
      topo.appendChild(acoes);

      const pre = document.createElement("pre");
      pre.className = "ai-code-pre";
      pre.textContent = codigo;

      wrap.appendChild(topo);
      wrap.appendChild(pre);
      container.appendChild(wrap);

      ultimoIndice = regexBloco.lastIndex;
    }

    const resto = texto.slice(ultimoIndice).trim();
    if (resto) {
      for (const linha of resto.split("\n")) {
        if (linha.trim()) {
          const p = document.createElement("p");
          p.innerHTML = formatarTextoInline(linha);
          container.appendChild(p);
        }
      }
    }
  }

  function adicionarMensagem(texto, autor = "bot", isErro = false) {
    const div = document.createElement("div");
    div.className = `ai-msg ${autor === "user" ? "ai-msg-user" : "ai-msg-bot"}`;
    if (isErro) div.classList.add("ai-msg-erro");

    const conteudo = document.createElement("div");
    conteudo.className = "ai-msg-conteudo";

    if (autor === "user") {
      conteudo.textContent = texto;
    } else {
      renderizarConteudoBot(conteudo, texto);
    }

    div.appendChild(conteudo);
    boxMensagens.appendChild(div);
    boxMensagens.scrollTop = boxMensagens.scrollHeight;
    return div;
  }

  async function enviarPergunta(textoPergunta) {
    const pergunta = textoPergunta.trim();
    if (!pergunta) return;

    adicionarMensagem(pergunta, "user");
    inputPergunta.value = "";
    inputPergunta.disabled = true;
    btnEnviar.disabled = true;

    const avisoEspera = cfg.provedor === "ollama"
      ? tr("ai.wait_ollama", "Processando no Ollama local (em CPU pode levar até 60s)...")
      : tr("ai.wait_cloud", "Consultando assistente...");
    const msgCarregando = adicionarMensagem(avisoEspera, "bot");

    try {
      const res = await Painel.rodarScript(CARD_ID, "perguntar.sh", {
        PROVEDOR: cfg.provedor,
        ENDPOINT: cfg.endpoint,
        MODELO: cfg.modelo,
        PERGUNTA: pergunta,
        IDIOMA: document.documentElement.lang || localStorage.getItem("caramello_idioma") || "pt-BR"
      });

      msgCarregando.remove();

      if (!res.ok) {
        adicionarMensagem(res.erro || tr("ai.erro_ia", "Falha ao obter resposta da IA."), "bot", true);
      } else {
        adicionarMensagem(res.saida || tr("ai.sem_resposta", "Sem resposta retornada."), "bot");
      }
    } catch (err) {
      msgCarregando.remove();
      adicionarMensagem(tr("ai.erro_comm", "Erro de comunicação com o backend do painel."), "bot", true);
    } finally {
      inputPergunta.disabled = false;
      btnEnviar.disabled = false;
      inputPergunta.focus();
    }
  }

  formChat?.addEventListener("submit", (e) => {
    e.preventDefault();
    enviarPergunta(inputPergunta.value);
  });

  chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      enviarPergunta(chip.dataset.perguntaKey ? tr(chip.dataset.perguntaKey, chip.dataset.pergunta) : (chip.dataset.pergunta || chip.textContent));
    });
  });

  btnLimpar?.addEventListener("click", () => {
    boxMensagens.replaceChildren();
    adicionarMensagem(tr("ai.conversa_limpa", "Conversa limpa. Como posso ajudar no seu servidor Debian?"), "bot");
  });

  btnConfig?.addEventListener("click", () => {
    selectProvedor.value = cfg.provedor;
    inputEndpoint.value = cfg.endpoint;
    inputModelo.value = cfg.modelo;
    inputApikey.value = "";
    atualizarCamposModal();
    modalConfig.classList.remove("oculto");
  });

  selectProvedor?.addEventListener("change", () => {
    const p = selectProvedor.value;
    const def = DEFAULTS[p] || DEFAULTS.ollama;
    inputEndpoint.value = def.endpoint;
    inputModelo.value = def.modelo;
    atualizarCamposModal();
  });

  btnsFecharConfig.forEach((b) => b.addEventListener("click", () => modalConfig.classList.add("oculto")));

  formConfig?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const novaChave = inputApikey.value.trim();
    try {
      const res = await Painel.fetchAPI("/api/ia/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provedor: selectProvedor.value,
          endpoint: inputEndpoint.value.trim(),
          modelo: inputModelo.value.trim(),
          apikey: novaChave
        })
      });
      if (!res || !res.ok) {
        alert(res?.erro || tr("ai.erro_salvar", "Falha ao salvar configuração."));
        return;
      }
      if (novaChave) {
        cfg.tem_apikey = true;
      }
      cfg.provedor = selectProvedor.value;
      cfg.endpoint = inputEndpoint.value.trim();
      cfg.modelo = inputModelo.value.trim();
      atualizarSubtitulo();
      modalConfig.classList.add("oculto");
    } catch (_) {
      alert(tr("ai.erro_salvar", "Falha ao salvar configuração."));
    }
  });

  await carregarConfigBackend();
}
