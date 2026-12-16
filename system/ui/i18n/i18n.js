const CHAVE_IDIOMA = "caramello_idioma";
const IDIOMAS = ["pt-BR", "en-US"];
let dict = {};

function detectarIdioma() {
  const salvo = localStorage.getItem(CHAVE_IDIOMA);
  if (salvo && IDIOMAS.includes(salvo)) return salvo;
  return (navigator.language || "pt-BR").toLowerCase().startsWith("pt") ? "pt-BR" : "en-US";
}

export function t(chave, fallback = "") {
  return dict[chave] || fallback || chave;
}

function trocarTextoPreservandoIcone(el, novoTexto) {
  const spanInterno = el.querySelector("span:not(.badge)");
  if (spanInterno) {
    if (spanInterno.textContent !== novoTexto) spanInterno.textContent = novoTexto;
    return;
  }
  const icone = el.querySelector("i");
  if (!icone) {
    if (el.textContent !== novoTexto) el.textContent = novoTexto;
    return;
  }
  const textos = Array.from(el.childNodes).filter((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim() !== "");
  if (textos.length > 0) {
    const alvo = textos[textos.length - 1];
    if (alvo.textContent !== " " + novoTexto) alvo.textContent = " " + novoTexto;
  }
}

export function aplicarTraducoes(raiz = document) {
  raiz.querySelectorAll("[data-i18n]").forEach((el) => {
    const val = dict[el.getAttribute("data-i18n")];
    if (val) trocarTextoPreservandoIcone(el, val);
  });

  raiz.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const val = dict[el.getAttribute("data-i18n-placeholder")];
    if (val && el.getAttribute("placeholder") !== val) el.setAttribute("placeholder", val);
  });

  raiz.querySelectorAll("[data-i18n-title]").forEach((el) => {
    const val = dict[el.getAttribute("data-i18n-title")];
    if (val && el.getAttribute("title") !== val) el.setAttribute("title", val);
  });

  document.querySelectorAll("[id^='card-container-']").forEach((box) => {
    const cid = box.id.replace("card-container-", "");
    const val = dict[`card.${cid}.nome`];
    const tit = box.querySelector(".card-title");
    if (val && tit) trocarTextoPreservandoIcone(tit, val);
  });

  document.querySelectorAll(".sidebar-item-btn[data-alvo-card]").forEach((btn) => {
    const cid = btn.dataset.alvoCard;
    const val = dict[`card.${cid}.nome`];
    if (!val) return;
    btn.title = val;
    const span = btn.querySelector(".sidebar-item-nome");
    if (span && span.textContent !== val) span.textContent = val;
  });
}

export async function definirIdioma(idioma) {
  const alvo = IDIOMAS.includes(idioma) ? idioma : "pt-BR";
  const resp = await fetch(`/ui/i18n/${alvo}.json`, { cache: "no-cache" });
  if (!resp.ok) return;
  dict = await resp.json();
  localStorage.setItem(CHAVE_IDIOMA, alvo);
  document.documentElement.lang = alvo;
  document.querySelectorAll(".seletor-idioma-caramello").forEach((s) => (s.value = alvo));
  aplicarTraducoes(document);
}

export async function iniciarI18n() {
  if (window.Painel) {
    window.Painel.t = t;
    window.Painel.definirIdioma = definirIdioma;
  }
  document.querySelectorAll(".seletor-idioma-caramello").forEach((s) => {
    s.addEventListener("change", (e) => definirIdioma(e.target.value));
  });
  document.addEventListener("painel:layout-carregado", () => {
    window.setTimeout(() => aplicarTraducoes(document), 250);
  });
  await definirIdioma(detectarIdioma());
}
