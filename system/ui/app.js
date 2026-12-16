import { iniciarI18n, t, aplicarTraducoes } from "/ui/i18n/i18n.js";
// ==========================================================================
// Meu Painel v1.0.0 — Maestro da UI Base, RBAC & Segurança
// ==========================================================================

let csrfToken = sessionStorage.getItem("csrf_token") || "";
let sessaoAtual = { usuario: "admin", perfil: "admin", terminal_habilitado: true };
let catalogoCards = {};
let layoutAtual = { metricas: [], infra: [], ocultos: [] };
let layoutEdicao = { metricas: [], infra: [], ocultos: [] };
let eventosAuditCache = [];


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
    if (sessaoAtual.perfil !== "admin" || !sessaoAtual.terminal_habilitado) {
      alert("Acesso ao Terminal Web bloqueado para este perfil ou desativado nas Políticas de Defesa.");
      return;
    }
    document.dispatchEvent(new CustomEvent("painel:abrir-terminal", { detail: { comando } }));
  },
};

document.addEventListener("DOMContentLoaded", async () => {
  await sincronizarSessao();
  aplicarPermissoesUI();
  await carregarComponentesBase();
  registrarEventosGlobais();
  await carregarDashboard();
});

async function sincronizarSessao() {
  try {
    const dados = await window.Painel.fetchAPI("/api/auth/me");
    if (!dados.ok) {
      window.location.href = "/login";
      return;
    }
    if (dados.csrf_token) {
      csrfToken = dados.csrf_token;
      sessionStorage.setItem("csrf_token", csrfToken);
    }
    sessaoAtual = {
      usuario: dados.usuario || "admin",
      perfil: dados.perfil || "admin",
      terminal_habilitado: dados.terminal_habilitado !== false,
    };
  } catch (_) {
    window.location.href = "/login";
  }
}

function aplicarPermissoesUI() {
  const badge = document.getElementById("badge-usuario-logado");
  if (badge) {
    const rotulos = { admin: t("modal.seg.role_admin", "Admin"), operador: t("modal.seg.role_operador", "Operador"), leitor: t("modal.seg.role_leitor", "Leitor") };
    badge.textContent = `${sessaoAtual.usuario} (${rotulos[sessaoAtual.perfil] || sessaoAtual.perfil})`;
  }

  const ehAdmin = sessaoAtual.perfil === "admin";
  const btnTerm = document.getElementById("btn-abrir-terminal");
  const btnLayout = document.getElementById("btn-personalizar-layout");
  const btnPlugins = document.getElementById("btn-gerenciar-plugins");

  if (btnTerm) btnTerm.classList.toggle("oculto", !ehAdmin || !sessaoAtual.terminal_habilitado);
  if (btnLayout) btnLayout.classList.toggle("oculto", !ehAdmin);
  if (btnPlugins) btnPlugins.classList.toggle("oculto", !ehAdmin);

  document.querySelectorAll(".seg-admin-only").forEach((el) => {
    el.classList.toggle("oculto", !ehAdmin);
  });
}

async function carregarComponentesBase() {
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

  if (sessaoAtual.perfil === "admin" && sessaoAtual.terminal_habilitado) {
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
    const cssID = `css-card-${id}`;
    if (!document.getElementById(cssID)) {
      const link = document.createElement("link");
      link.id = cssID;
      link.rel = "stylesheet";
      link.href = `/cards/${id}/${id}.css`;
      document.head.appendChild(link);
    }

    const respHTML = await fetch(`/cards/${id}/${id}.html`);
    if (!respHTML.ok) return;

    const textoHTML = await respHTML.text();
    const doc = new DOMParser().parseFromString(textoHTML, "text/html");
    const elementoCard = doc.body.firstElementChild;
    if (!elementoCard) return;

    elementoCard.id = `card-container-${id}`;
    gridDestino.appendChild(elementoCard);

    const modulo = await import(`/cards/${id}/${id}.js?v=${Date.now()}`);
    if (typeof modulo.iniciarCard === "function") {
      await modulo.iniciarCard(elementoCard, window.Painel);
    }
  } catch (err) {
    console.error(`Erro ao carregar card '${id}':`, err);
  }
}

function registrarEventosGlobais() {
  document.getElementById("btn-sair")?.addEventListener("click", async () => {
    await window.Painel.fetchAPI("/api/auth/logout", { method: "POST" });
    sessionStorage.removeItem("csrf_token");
    window.location.href = "/login";
  });

  document.getElementById("btn-abrir-terminal")?.addEventListener("click", () => {
    window.Painel.abrirTerminalComComando("");
  });

  document.getElementById("btn-personalizar-layout")?.addEventListener("click", () => {
    abrirModalLayout();
  });

  document.getElementById("btn-gerenciar-plugins")?.addEventListener("click", () => {
    abrirModalPlugins();
  });

  document.getElementById("btn-perfil-usuario")?.addEventListener("click", () => {
    abrirModalPerfil();
  });

  document.querySelectorAll("[data-fechar-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const modalID = btn.getAttribute("data-fechar-modal");
      document.getElementById(modalID)?.classList.add("oculto");
    });
  });

  document.querySelectorAll(".seg-tab").forEach((tab) => {
    tab.addEventListener("click", async () => {
      const alvo = tab.getAttribute("data-seg-tab");
      document.querySelectorAll(".seg-tab").forEach((t) => t.classList.remove("active"));
      document.querySelectorAll(".seg-painel").forEach((p) => p.classList.add("oculto"));
      tab.classList.add("active");
      document.querySelector(`.seg-painel[data-seg-painel="${alvo}"]`)?.classList.remove("oculto");

      if (alvo === "usuarios") await carregarUsuariosPainel();
      if (alvo === "politicas") await carregarPoliticasSeguranca();
      if (alvo === "auditoria") await carregarAuditoria();
    });
  });

  document.getElementById("btn-salvar-layout")?.addEventListener("click", async () => {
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

  document.getElementById("form-instalar-plugin")?.addEventListener("submit", async (evento) => {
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
    } catch (_) {
      feedback.classList.remove("oculto");
      feedback.classList.add("texto-erro");
      feedback.textContent = "Erro ao enviar pacote ZIP.";
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById("form-alterar-senha")?.addEventListener("submit", async (evento) => {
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
    try {
      const resp = await window.Painel.fetchAPI("/api/auth/senha", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senha_atual: senhaAtual, nova_senha: novaSenha }),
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
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById("form-painel-usuario")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fb = document.getElementById("seg-user-feedback");
    fb.classList.add("oculto");

    const payload = {
      username: document.getElementById("seg-user-nome").value.trim(),
      senha: document.getElementById("seg-user-senha").value,
      perfil: document.getElementById("seg-user-perfil").value,
      ativo: document.getElementById("seg-user-ativo").checked,
    };

    const resp = await window.Painel.fetchAPI("/api/usuarios", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    fb.classList.remove("oculto", "texto-erro", "texto-sucesso");
    if (!resp.ok) {
      fb.classList.add("texto-erro");
      fb.textContent = resp.erro || "Falha ao salvar usuário.";
      return;
    }

    fb.classList.add("texto-sucesso");
    fb.textContent = `Usuário '${payload.username}' salvo com sucesso.`;
    document.getElementById("form-painel-usuario").reset();
    document.getElementById("seg-user-ativo").checked = true;
    await carregarUsuariosPainel();
  });

  document.getElementById("form-seg-politicas")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fb = document.getElementById("seg-pol-feedback");
    fb.classList.add("oculto");

    const ipsRaw = document.getElementById("pol-ips-permitidos").value;
    const ips = ipsRaw
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    const payload = {
      max_tentativas_ip: parseInt(document.getElementById("pol-max-tentativas").value, 10) || 5,
      tempo_bloqueio_min: parseInt(document.getElementById("pol-tempo-bloqueio").value, 10) || 15,
      expiracao_inatividade_min: parseInt(document.getElementById("pol-expiracao-inat").value, 10) || 60,
      ips_permitidos: ips,
      terminal_habilitado: document.getElementById("pol-terminal-hab").checked,
    };

    const resp = await window.Painel.fetchAPI("/api/seguranca/politicas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    fb.classList.remove("oculto", "texto-erro", "texto-sucesso");
    if (!resp.ok) {
      fb.classList.add("texto-erro");
      fb.textContent = resp.erro || "Erro ao salvar políticas.";
      return;
    }

    fb.classList.add("texto-sucesso");
    fb.textContent = "Políticas de defesa aplicadas imediatamente.";
    sessaoAtual.terminal_habilitado = payload.terminal_habilitado;
    aplicarPermissoesUI();
  });

  document.getElementById("btn-recarregar-audit")?.addEventListener("click", carregarAuditoria);
  document.getElementById("seg-audit-filtro")?.addEventListener("input", renderizarEventosAuditoria);
}

function abrirModalPerfil() {
  document.getElementById("form-alterar-senha")?.reset();
  document.getElementById("perfil-feedback")?.classList.add("oculto");
  document.querySelectorAll(".seg-tab").forEach((t, idx) => t.classList.toggle("active", idx === 0));
  document.querySelectorAll(".seg-painel").forEach((p, idx) => p.classList.toggle("oculto", idx !== 0));
  document.getElementById("modal-perfil")?.classList.remove("oculto");
}

async function carregarUsuariosPainel() {
  const resp = await window.Painel.fetchAPI("/api/usuarios");
  const box = document.getElementById("seg-lista-usuarios");
  if (!box || !resp.ok) return;

  box.replaceChildren();
  const rotulos = { admin: t("modal.seg.role_admin", "Admin"), operador: t("modal.seg.role_operador", "Operador"), leitor: t("modal.seg.role_leitor", "Leitor") };

  for (const u of resp.usuarios || []) {
    const item = document.createElement("div");
    item.className = "seg-user-item";

    const info = document.createElement("div");
    info.className = "seg-user-info";

    const nome = document.createElement("strong");
    nome.textContent = u.username;

    const badgePerfil = document.createElement("span");
    badgePerfil.className = `badge ${u.perfil === "admin" ? "badge-danger" : u.perfil === "operador" ? "badge-warning" : "badge-muted"}`;
    badgePerfil.textContent = rotulos[u.perfil] || u.perfil;

    const badgeStatus = document.createElement("span");
    badgeStatus.className = `badge ${u.ativo ? "badge-success" : "badge-muted"}`;
    badgeStatus.textContent = u.ativo ? t("modal.seg.ativo", "Ativo") : t("modal.seg.inativo", "Inativo");

    info.append(nome, badgePerfil, badgeStatus);

    const acoes = document.createElement("div");
    acoes.className = "seg-user-acoes";

    const btnEditar = document.createElement("button");
    btnEditar.type = "button";
    btnEditar.className = "btn btn-sm";
    btnEditar.textContent = t("modal.seg.editar", "Editar");
    btnEditar.addEventListener("click", () => {
      document.getElementById("seg-user-nome").value = u.username;
      document.getElementById("seg-user-senha").value = "";
      document.getElementById("seg-user-perfil").value = u.perfil;
      document.getElementById("seg-user-ativo").checked = Boolean(u.ativo);
    });

    acoes.appendChild(btnEditar);

    if (u.username !== sessaoAtual.usuario) {
      const btnDel = document.createElement("button");
      btnDel.type = "button";
      btnDel.className = "btn btn-sm btn-danger";
      btnDel.textContent = t("modal.seg.excluir", "Excluir");
      btnDel.addEventListener("click", async () => {
        if (!confirm(`Remover o usuário "${u.username}" do painel?`)) return;
        const delResp = await window.Painel.fetchAPI(`/api/usuarios/${encodeURIComponent(u.username)}`, { method: "DELETE" });
        if (delResp.ok) {
          await carregarUsuariosPainel();
        } else {
          alert(delResp.erro || "Erro ao remover usuário.");
        }
      });
      acoes.appendChild(btnDel);
    }

    item.append(info, acoes);
    box.appendChild(item);
  }
}

async function carregarPoliticasSeguranca() {
  const resp = await window.Painel.fetchAPI("/api/seguranca/politicas");
  if (!resp.ok) return;

  const p = resp.politicas || {};
  document.getElementById("pol-max-tentativas").value = p.max_tentativas_ip || 5;
  document.getElementById("pol-tempo-bloqueio").value = p.tempo_bloqueio_min || 15;
  document.getElementById("pol-expiracao-inat").value = p.expiracao_inatividade_min || 60;
  document.getElementById("pol-ips-permitidos").value = Array.isArray(p.ips_permitidos) ? p.ips_permitidos.join("\n") : "";
  document.getElementById("pol-terminal-hab").checked = p.terminal_habilitado !== false;

  const boxBans = document.getElementById("seg-lista-bans");
  boxBans.replaceChildren();
  const bans = resp.ips_bloqueados || [];

  if (bans.length === 0) {
    const vazio = document.createElement("p");
    vazio.className = "texto-muted";
    vazio.textContent = t("modal.seg.sem_bans", "Nenhum IP bloqueado no momento.");
    boxBans.appendChild(vazio);
    return;
  }

  for (const b of bans) {
    const row = document.createElement("div");
    row.className = "seg-ban-item";
    const span = document.createElement("span");
    span.textContent = `${b.ip} — bloqueado por mais ${b.restante}`;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-sm";
    btn.textContent = t("modal.seg.desbloquear", "Desbloquear");
    btn.addEventListener("click", async () => {
      await window.Painel.fetchAPI("/api/seguranca/desbloquear-ip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ip: b.ip }),
      });
      await carregarPoliticasSeguranca();
    });
    row.append(span, btn);
    boxBans.appendChild(row);
  }
}

async function carregarAuditoria() {
  const box = document.getElementById("seg-audit-lista");
  if (!box) return;
  box.textContent = t("modal.seg.audit_carregando", "Carregando registros...");
  const resp = await window.Painel.fetchAPI("/api/auditoria");
  if (!resp.ok) {
    box.textContent = t("modal.seg.audit_erro", "Erro ao carregar auditoria.");
    return;
  }
  eventosAuditCache = resp.eventos || [];
  renderizarEventosAuditoria();
}

function renderizarEventosAuditoria() {
  const box = document.getElementById("seg-audit-lista");
  const filtro = (document.getElementById("seg-audit-filtro")?.value || "").toLowerCase().trim();
  box.replaceChildren();

  const filtrados = filtro
    ? eventosAuditCache.filter((l) => l.toLowerCase().includes(filtro))
    : eventosAuditCache;

  if (filtrados.length === 0) {
    const vazio = document.createElement("p");
    vazio.className = "texto-muted";
    vazio.textContent = t("modal.seg.audit_vazio", "Nenhum registro encontrado.");
    box.appendChild(vazio);
    return;
  }

  for (const linha of filtrados) {
    const div = document.createElement("div");
    div.className = "seg-audit-linha";
    if (linha.includes("BLOQUEIO") || linha.includes("FALHA") || linha.includes("DEFESA") || linha.includes("RBAC")) {
      div.classList.add("alerta");
    }
    div.textContent = linha;
    box.appendChild(div);
  }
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

    clone.querySelector(".item-nome").textContent = t(`card.${id}.nome`, meta.nome);
    clone.querySelector(".item-desc").textContent = t(`card.${id}.desc`, meta.descricao || "");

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

    btnToggle.textContent = ehOculto ? t("modal.layout.ativar", "Ativar") : t("modal.layout.ocultar", "Ocultar");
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

    aplicarTraducoes(clone);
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
    clone.querySelector(".plugin-nome").textContent = t(`card.${card.id}.nome`, card.nome);
    clone.querySelector(".plugin-desc").textContent = t(`card.${card.id}.desc`, card.descricao || "");

    const badge = clone.querySelector(".plugin-tipo");
    badge.textContent = card.nativo ? t("modal.plugins.nativo", "Core Nativo") : "Plugin";
    badge.classList.add(card.nativo ? "badge-muted" : "badge-success");

    const btnRemover = clone.querySelector(".btn-remover-plugin");
    if (card.nativo) {
      btnRemover.disabled = true;
      btnRemover.title = t("modal.plugins.tip_nativo", "Cards nativos do núcleo não podem ser removidos");
    } else {
      btnRemover.addEventListener("click", async () => {
        const resp = await window.Painel.fetchAPI(`/api/plugins/${card.id}`, { method: "DELETE" });
        if (resp.ok) {
          await carregarDashboard();
          await renderizarListaPlugins();
        }
      });
    }

    aplicarTraducoes(clone);
    container.appendChild(clone);
  }
}

let timerResizeInfra = null;
window.addEventListener("resize", () => {
  clearTimeout(timerResizeInfra);
  timerResizeInfra = setTimeout(async () => {
    const novoLimite = limiteInfraPorTela();
    if (ultimoLimiteInfra && novoLimite !== ultimoLimiteInfra) {
      for (const id of layoutAtual.infra) {
    if (catalogoCards[id]) {
      await montarCardNoGrid(id, gridInfra);
    }
  }
      document.dispatchEvent(new CustomEvent("painel:layout-carregado", {
        detail: { layout: layoutAtual, catalogo: catalogoCards }
      }));
    }
  }, 300);
});

iniciarI18n();
