// ==========================================================================
// Meu Painel v1.0.0 — Lógica Isolada da Sidebar Retrátil
// Premissa: Zero HTML em strings, zero style inline, uso estrito de <template>
// ==========================================================================

const CHAVE_ESTADO_SIDEBAR = "meu_painel_sidebar_expandida";

export function iniciarSidebar() {
  const sidebar = document.getElementById("sidebar");
  const btnToggle = document.getElementById("btn-toggle-sidebar");
  if (!sidebar || !btnToggle) return;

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
    document.getElementById("btn-abrir-terminal")?.click();
  });

  document.getElementById("sidebar-btn-layout")?.addEventListener("click", () => {
    document.getElementById("btn-personalizar-layout")?.click();
  });

  document.getElementById("sidebar-btn-plugins")?.addEventListener("click", () => {
    document.getElementById("btn-gerenciar-plugins")?.click();
  });

  // Atualiza atalhos dinâmicos sempre que o layout do dashboard é carregado ou salvo
  document.addEventListener("painel:layout-carregado", (evento) => {
    const { layout, catalogo } = evento.detail || {};
    if (!layout || !catalogo) return;

    renderizarGrupoSidebar("sidebar-lista-metricas", layout.metricas || [], catalogo);
    renderizarGrupoSidebar("sidebar-lista-infra", layout.infra || [], catalogo);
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
  document.querySelectorAll(".sidebar-item-btn.ativo").forEach((el) => {
    el.classList.remove("ativo");
  });
  btnClicado.classList.add("ativo");

  const cardEl = document.getElementById(`card-container-${cardID}`);
  if (!cardEl) return;

  cardEl.scrollIntoView({ behavior: "smooth", block: "center" });
  cardEl.classList.add("card-destaque-foco");

  window.setTimeout(() => {
    cardEl.classList.remove("card-destaque-foco");
  }, 1400);
}
