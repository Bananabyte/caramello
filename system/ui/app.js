// ==========================================================================
// Meu Painel v1.0.0 — Maestro da UI Base & SDK da Ponte de Sistema
// Premissa: Zero HTML gerado no JS (uso estrito de <template> e cloneNode)
// ==========================================================================

let csrfToken = sessionStorage.getItem("csrf_token") || "";
let catalogoCards = {};
let layoutAtual = { metricas: [], infra: [], ocultos: [] };
let layoutEdicao = { metricas: [], infra: [], ocultos: [] };

// SDK Global exposto para todos os cards (nativos e plugins .zip)
window.Painel = {
  async fetchAPI(url, opcoes = {}) {
    const headers = new Headers(opcoes.headers || {});
    const metodo = (opcoes.method || "GET").toUpperCase();

    if (metodo !== "GET" && metodo !== "HEAD" && csrfToken) {
      headers.set("X-CSRF-Token", csrfToken);
    }

    const resp = await fetch(url, { ...opcoes, headers });
    if (resp.status === 401) {
      window.location.href = "/login";
      throw new Error("Sessão expirada");
    }
    return resp.json();
  },

  async rodarScript(cardID, script, parametros = {}) {
    return this.fetchAPI("/api/bridge/script", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ card_id: cardID, script, parametros }),
    });
  },

  async lerArquivo(caminho) {
    const query = new URLSearchParams({ caminho });
    return this.fetchAPI(`/api/bridge/arquivo?${query.toString()}`);
  },

  async verificarDependencias(comandos = []) {
    const query = new URLSearchParams({ comandos: comandos.join(",") });
    return this.fetchAPI(`/api/dependencias?${query.toString()}`);
  },

  abrirTerminalComComando(comando = "") {
    document.dispatchEvent(new CustomEvent("painel:abrir-terminal", { detail: { comando } }));
  },
};

// Inicialização da Aplicação
document.addEventListener("DOMContentLoaded", async () => {
  await sincronizarSessao();
  await carregarComponentesBase();
  registrarEventosGlobais();
  await carregarDashboard();
});

async function sincronizarSessao() {
  try {
    const dados = await window.Painel.fetchAPI("/api/auth/me");
    if (dados.ok && dados.csrf_token) {
      csrfToken = dados.csrf_token;
      sessionStorage.setItem("csrf_token", csrfToken);
    }
  } catch (_) {
    window.location.href = "/login";
  }
}

async function carregarComponentesBase() {
  // Carrega Sidebar isolada
  try {
    const respSide = await fetch("/ui/sidebar/sidebar.html");
    if (respSide.ok) {
      const htmlSide = await respSide.text();
      const docSide = new DOMParser().parseFromString(htmlSide, "text/html");
      const containerSide = document.getElementById("sidebar-container");
      containerSide.replaceChildren(...docSide.body.childNodes);
      const modSide = await import("/ui/sidebar/sidebar.js");
      if (typeof modSide.iniciarSidebar === "function") {
        modSide.iniciarSidebar();
      }
    }
  } catch (err) {
    console.warn("Sidebar ainda não disponível:", err);
  }

  // Carrega Terminal Web isolado
  try {
    const respTerm = await fetch("/ui/terminal/terminal.html");
    if (respTerm.ok) {
      const htmlTerm = await respTerm.text();
      const docTerm = new DOMParser().parseFromString(htmlTerm, "text/html");
      const containerTerm = document.getElementById("terminal-container");
      containerTerm.replaceChildren(...docTerm.body.childNodes);
      const modTerm = await import("/ui/terminal/terminal.js");
      if (typeof modTerm.iniciarTerminal === "function") {
        modTerm.iniciarTerminal();
      }
    }
  } catch (err) {
    console.warn("Terminal ainda não disponível:", err);
  }
}

async function carregarDashboard() {
  const dados = await window.Painel.fetchAPI("/api/config/layout");
  if (!dados.ok) return;

  catalogoCards = {};
  for (const card of dados.cards || []) {
    catalogoCards[card.id] = card;
  }

  layoutAtual = reconciliarLayout(dados.layout, dados.cards || []);

  const gridMetricas = document.getElementById("grid-metricas");
  const gridInfra = document.getElementById("grid-infra");
  gridMetricas.replaceChildren();
  gridInfra.replaceChildren();

  for (const id of layoutAtual.metricas) {
    if (catalogoCards[id]) {
      await montarCardNoGrid(id, gridMetricas);
    }
  }

  for (const id of layoutAtual.infra) {
    if (catalogoCards[id]) {
      await montarCardNoGrid(id, gridInfra);
    }
  }

  document.dispatchEvent(
    new CustomEvent("painel:layout-carregado", {
      detail: { layout: layoutAtual, catalogo: catalogoCards },
    })
  );
}

// Garante que novos cards descobertos apareçam na lista mesmo que ainda não estejam no config.json
function reconciliarLayout(layoutSalvo, listaCards) {
  const resultado = {
    metricas: [...(layoutSalvo?.metricas || [])],
    infra: [...(layoutSalvo?.infra || [])],
    ocultos: [...(layoutSalvo?.ocultos || [])],
  };

  const jaMapeados = new Set([...resultado.metricas, ...resultado.infra, ...resultado.ocultos]);

  for (const card of listaCards) {
    if (!jaMapeados.has(card.id)) {
      if (!card.ativo_padrao) {
        resultado.ocultos.push(card.id);
      } else if (card.grupo === "metricas") {
        resultado.metricas.push(card.id);
      } else {
        resultado.infra.push(card.id);
      }
    }
  }

  return resultado;
}

async function montarCardNoGrid(id, gridDestino) {
  try {
    // 1. Injeta o CSS exclusivo do card (apenas uma vez)
    const cssID = `css-card-${id}`;
    if (!document.getElementById(cssID)) {
      const link = document.createElement("link");
      link.id = cssID;
      link.rel = "stylesheet";
      link.href = `/cards/${id}/${id}.css`;
      document.head.appendChild(link);
    }

    // 2. Busca o template HTML puro do card
    const respHTML = await fetch(`/cards/${id}/${id}.html`);
    if (!respHTML.ok) return;

    const textoHTML = await respHTML.text();
    const doc = new DOMParser().parseFromString(textoHTML, "text/html");
    const elementoCard = doc.body.firstElementChild;
    if (!elementoCard) return;

    elementoCard.id = `card-container-${id}`;
    gridDestino.appendChild(elementoCard);

    // 3. Importa e inicializa o módulo JS isolado do card
    const modulo = await import(`/cards/${id}/${id}.js?v=${Date.now()}`);
    if (typeof modulo.iniciarCard === "function") {
      await modulo.iniciarCard(elementoCard, window.Painel);
    }
  } catch (err) {
    console.error(`Erro ao carregar card '${id}':`, err);
  }
}

// --- Eventos Globais, Modal de Layout, Plugins e Perfil ---

function registrarEventosGlobais() {
  document.getElementById("btn-sair").addEventListener("click", async () => {
    await window.Painel.fetchAPI("/api/auth/logout", { method: "POST" });
    sessionStorage.removeItem("csrf_token");
    window.location.href = "/login";
  });

  document.getElementById("btn-abrir-terminal").addEventListener("click", () => {
    window.Painel.abrirTerminalComComando("");
  });

  document.getElementById("btn-personalizar-layout").addEventListener("click", () => {
    abrirModalLayout();
  });

  document.getElementById("btn-gerenciar-plugins").addEventListener("click", () => {
    abrirModalPlugins();
  });

  document.getElementById("btn-perfil-usuario").addEventListener("click", () => {
    abrirModalPerfil();
  });

  document.querySelectorAll("[data-fechar-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const modalID = btn.getAttribute("data-fechar-modal");
      document.getElementById(modalID)?.classList.add("oculto");
    });
  });

  document.getElementById("btn-salvar-layout").addEventListener("click", async () => {
    const resp = await window.Painel.fetchAPI("/api/config/layout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(layoutEdicao),
    });

    if (resp.ok) {
      document.getElementById("modal-layout").classList.add("oculto");
      await carregarDashboard();
    }
  });

  document.getElementById("form-instalar-plugin").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const input = document.getElementById("input-arquivo-plugin");
    const feedback = document.getElementById("plugin-feedback");
    const btn = document.getElementById("btn-enviar-plugin");

    if (!input.files || input.files.length === 0) return;

    const formData = new FormData();
    formData.append("plugin", input.files[0]);

    btn.disabled = true;
    feedback.classList.add("oculto");

    try {
      const resp = await window.Painel.fetchAPI("/api/plugins/instalar", {
        method: "POST",
        body: formData,
      });

      feedback.classList.remove("oculto", "texto-erro", "texto-sucesso");
      if (!resp.ok) {
        feedback.classList.add("texto-erro");
        feedback.textContent = resp.erro || "Falha ao instalar plugin.";
        return;
      }

      feedback.classList.add("texto-sucesso");
      feedback.textContent = `Plugin "${resp.manifest.nome}" instalado com sucesso!`;
      input.value = "";
      await carregarDashboard();
      await renderizarListaPlugins();
    } catch (err) {
      feedback.classList.remove("oculto");
      feedback.classList.add("texto-erro");
      feedback.textContent = "Erro ao enviar pacote ZIP.";
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById("form-alterar-senha").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const senhaAtual = document.getElementById("input-senha-atual").value;
    const novaSenha = document.getElementById("input-nova-senha").value;
    const confirmarSenha = document.getElementById("input-confirmar-senha").value;
    const feedback = document.getElementById("perfil-feedback");
    const btn = document.getElementById("btn-salvar-senha");

    feedback.classList.remove("oculto", "texto-erro", "texto-sucesso");

    if (novaSenha.length < 8) {
      feedback.classList.add("texto-erro");
      feedback.textContent = "A nova senha deve ter pelo menos 8 caracteres.";
      return;
    }

    if (novaSenha !== confirmarSenha) {
      feedback.classList.add("texto-erro");
      feedback.textContent = "A confirmação da nova senha não confere.";
      return;
    }

    btn.disabled = true;
    feedback.classList.add("oculto");

    try {
      const resp = await window.Painel.fetchAPI("/api/auth/senha", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          senha_atual: senhaAtual,
          nova_senha: novaSenha,
        }),
      });

      feedback.classList.remove("oculto", "texto-erro", "texto-sucesso");
      if (!resp.ok) {
        feedback.classList.add("texto-erro");
        feedback.textContent = resp.erro || "Não foi possível alterar a senha.";
        return;
      }

      feedback.classList.add("texto-sucesso");
      feedback.textContent = resp.mensagem || "Senha alterada com sucesso!";
      document.getElementById("form-alterar-senha").reset();
    } catch (err) {
      feedback.classList.remove("oculto");
      feedback.classList.add("texto-erro");
      feedback.textContent = "Erro de comunicação com o servidor.";
    } finally {
      btn.disabled = false;
    }
  });
}

function abrirModalPerfil() {
  const form = document.getElementById("form-alterar-senha");
  const feedback = document.getElementById("perfil-feedback");
  form?.reset();
  feedback?.classList.add("oculto");
  document.getElementById("modal-perfil")?.classList.remove("oculto");
  document.getElementById("input-senha-atual")?.focus();
}

function abrirModalLayout() {
  layoutEdicao = {
    metricas: [...layoutAtual.metricas],
    infra: [...layoutAtual.infra],
    ocultos: [...layoutAtual.ocultos],
  };
  renderizarListasLayout();
  document.getElementById("modal-layout").classList.remove("oculto");
}

function renderizarListasLayout() {
  preencherSecaoLayout("lista-layout-metricas", "metricas", false);
  preencherSecaoLayout("lista-layout-infra", "infra", false);
  preencherSecaoLayout("lista-layout-ocultos", "ocultos", true);
}

function preencherSecaoLayout(containerID, chaveGrupo, ehOculto) {
  const container = document.getElementById(containerID);
  const template = document.getElementById("tpl-layout-item");
  container.replaceChildren();

  const lista = layoutEdicao[chaveGrupo];
  lista.forEach((id, indice) => {
    const meta = catalogoCards[id];
    if (!meta) return;

    const clone = template.content.cloneNode(true);
    const icone = clone.querySelector(".item-icone");
    icone.className = `item-icone ${meta.icone || "fa-solid fa-cube"}`;

    clone.querySelector(".item-nome").textContent = meta.nome;
    clone.querySelector(".item-desc").textContent = meta.descricao || "";

    const btnSubir = clone.querySelector(".btn-subir");
    const btnDescer = clone.querySelector(".btn-descer");
    const btnToggle = clone.querySelector(".btn-alternar-visibilidade");

    if (ehOculto || indice === 0) btnSubir.disabled = true;
    if (ehOculto || indice === lista.length - 1) btnDescer.disabled = true;

    btnSubir.addEventListener("click", () => {
      [lista[indice - 1], lista[indice]] = [lista[indice], lista[indice - 1]];
      renderizarListasLayout();
    });

    btnDescer.addEventListener("click", () => {
      [lista[indice + 1], lista[indice]] = [lista[indice], lista[indice + 1]];
      renderizarListasLayout();
    });

    btnToggle.textContent = ehOculto ? "Ativar" : "Ocultar";
    btnToggle.addEventListener("click", () => {
      layoutEdicao[chaveGrupo] = lista.filter((item) => item !== id);
      if (ehOculto) {
        const destino = meta.grupo === "metricas" ? "metricas" : "infra";
        layoutEdicao[destino].push(id);
      } else {
        layoutEdicao.ocultos.push(id);
      }
      renderizarListasLayout();
    });

    container.appendChild(clone);
  });
}

async function abrirModalPlugins() {
  document.getElementById("plugin-feedback").classList.add("oculto");
  await renderizarListaPlugins();
  document.getElementById("modal-plugins").classList.remove("oculto");
}

async function renderizarListaPlugins() {
  const dados = await window.Painel.fetchAPI("/api/plugins");
  if (!dados.ok) return;

  const container = document.getElementById("lista-plugins-instalados");
  const template = document.getElementById("tpl-plugin-item");
  container.replaceChildren();

  for (const card of dados.cards || []) {
    const clone = template.content.cloneNode(true);
    clone.querySelector(".plugin-icone").className = `plugin-icone ${card.icone || "fa-solid fa-puzzle-piece"}`;
    clone.querySelector(".plugin-nome").textContent = card.nome;
    clone.querySelector(".plugin-desc").textContent = card.descricao || "";

    const badge = clone.querySelector(".plugin-tipo");
    badge.textContent = card.nativo ? "Core Nativo" : "Plugin";
    badge.classList.add(card.nativo ? "badge-muted" : "badge-success");

    const btnRemover = clone.querySelector(".btn-remover-plugin");
    if (card.nativo) {
      btnRemover.disabled = true;
      btnRemover.title = "Cards nativos do núcleo não podem ser removidos";
    } else {
      btnRemover.addEventListener("click", async () => {
        const resp = await window.Painel.fetchAPI(`/api/plugins/${card.id}`, { method: "DELETE" });
        if (resp.ok) {
          await carregarDashboard();
          await renderizarListaPlugins();
        }
      });
    }

    container.appendChild(clone);
  }
}
