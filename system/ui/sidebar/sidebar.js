// ==========================================================================
// Meu Painel v1.0.0 — Lógica Isolada da Sidebar Retrátil e Modo Foco Modal
// Premissa: Zero HTML em strings, zero style inline, uso estrito de <template>
// ==========================================================================

const CHAVE_ESTADO_SIDEBAR = "meu_painel_sidebar_expandida";

let cardEmFocoAtual = null;
let backdropFocoEl = null;

export function iniciarSidebar() {
  const sidebar = document.getElementById("sidebar");
  const btnToggle = document.getElementById("btn-toggle-sidebar");
  if (!sidebar || !btnToggle) return;

  garantirBackdropFoco();

  // Restaura estado expandido/recolhido salvo localmente
  if (localStorage.getItem(CHAVE_ESTADO_SIDEBAR) === "1") {
    sidebar.classList.add("expandida");
  }

  btnToggle.addEventListener("click", () => {
    const expandida = sidebar.classList.toggle("expandida");
    localStorage.setItem(CHAVE_ESTADO_SIDEBAR, expandida ? "1" : "0");
  });

  // Atalhos do rodapé da sidebar delegam para os botões da topbar
  document.getElementById("sidebar-btn-terminal")?.addEventListener("click", () => {
    fecharFocoModal();
    document.getElementById("btn-abrir-terminal")?.click();
  });

  document.getElementById("sidebar-btn-layout")?.addEventListener("click", () => {
    fecharFocoModal();
    document.getElementById("btn-personalizar-layout")?.click();
  });

  document.getElementById("sidebar-btn-plugins")?.addEventListener("click", () => {
    fecharFocoModal();
    document.getElementById("btn-gerenciar-plugins")?.click();
  });

  // Fecha o modo foco ao pressionar Esc (desde que não haja um sub-modal aberto por cima)
  document.addEventListener("keydown", (evento) => {
    if (evento.key !== "Escape" || !cardEmFocoAtual) return;
    const subModalAberto = cardEmFocoAtual.querySelector(".modal-overlay:not(.oculto)");
    if (subModalAberto) return;
    fecharFocoModal();
  });

  // Atualiza atalhos dinâmicos sempre que o layout do dashboard é carregado ou salvo
  document.addEventListener("painel:layout-carregado", (evento) => {
    fecharFocoModal();
    const { layout, catalogo } = evento.detail || {};
    if (!layout || !catalogo) return;

    renderizarGrupoSidebar("sidebar-lista-metricas", layout.metricas || [], catalogo);
    renderizarGrupoSidebar("sidebar-lista-infra", layout.infra || [], catalogo);
  });
}

function garantirBackdropFoco() {
  if (backdropFocoEl) return backdropFocoEl;
  backdropFocoEl = document.createElement("div");
  backdropFocoEl.className = "foco-modal-backdrop";
  backdropFocoEl.addEventListener("click", () => {
    fecharFocoModal();
  });
  document.body.appendChild(backdropFocoEl);
  return backdropFocoEl;
}

function fecharFocoModal() {
  if (cardEmFocoAtual) {
    cardEmFocoAtual.classList.remove("card-destaque-foco");
    const btnFechar = cardEmFocoAtual.querySelector(".btn-fechar-foco-modal");
    if (btnFechar) btnFechar.remove();
    cardEmFocoAtual = null;
  }

  if (backdropFocoEl) {
    backdropFocoEl.classList.remove("visivel");
  }

  document.querySelectorAll(".sidebar-item-btn.ativo").forEach((el) => {
    el.classList.remove("ativo");
  });
}

function renderizarGrupoSidebar(listaID, idsCards, catalogo) {
  const listaEl = document.getElementById(listaID);
  const template = document.getElementById("tpl-sidebar-item");
  if (!listaEl || !template) return;

  listaEl.replaceChildren();

  const grupoEl = listaEl.closest(".sidebar-grupo");
  let adicionados = 0;

  for (const id of idsCards) {
    const meta = catalogo[id];
    if (!meta) continue;

    const clone = template.content.cloneNode(true);
    const btn = clone.querySelector(".sidebar-item-btn");
    const icone = clone.querySelector(".sidebar-item-icone");
    const nome = clone.querySelector(".sidebar-item-nome");

    btn.title = meta.nome;
    btn.dataset.alvoCard = id;
    icone.className = `sidebar-item-icone ${meta.icone || "fa-solid fa-cube"}`;
    nome.textContent = meta.nome;

    btn.addEventListener("click", () => {
      navegarParaCard(id, btn);
    });

    listaEl.appendChild(clone);
    adicionados++;
  }

  if (grupoEl) {
    grupoEl.classList.toggle("oculto", adicionados === 0);
  }
}

function navegarParaCard(cardID, btnClicado) {
  const cardEl = document.getElementById(`card-container-${cardID}`);
  if (!cardEl) return;

  // Se clicar no mesmo card já em foco, fecha o modal e retorna ao grid
  if (cardEmFocoAtual === cardEl) {
    fecharFocoModal();
    return;
  }

  fecharFocoModal();

  btnClicado.classList.add("ativo");
  garantirBackdropFoco().classList.add("visivel");

  cardEl.classList.add("card-destaque-foco");
  cardEmFocoAtual = cardEl;

  // Adiciona botão de fechar no cabeçalho do card expandido (DOM puro, sem HTML string)
  const headerEl = cardEl.querySelector(".card-header");
  if (headerEl && !headerEl.querySelector(".btn-fechar-foco-modal")) {
    const btnFechar = document.createElement("button");
    btnFechar.type = "button";
    btnFechar.className = "btn-fechar-foco-modal";
    btnFechar.title = "Sair do modo foco (Esc)";

    const icone = document.createElement("i");
    icone.className = "fa-solid fa-xmark";
    const texto = document.createElement("span");
    texto.textContent = "Fechar";

    btnFechar.append(icone, texto);
    btnFechar.addEventListener("click", (e) => {
      e.stopPropagation();
      fecharFocoModal();
    });

    headerEl.appendChild(btnFechar);
  }
}
