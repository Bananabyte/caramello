const tr = (k, fb) => window.Painel?.t?.(k, fb) || fb;

export async function iniciarCard(cardEl, Painel) {
  let mdnsActive = false;

  const bannerDep = cardEl.querySelector(".fa-banner-dep");
  const badgeMdns = cardEl.querySelector(".fa-badge-mdns");
  const btnToggle = cardEl.querySelector(".fa-btn-toggle-mdns");
  const elFp = cardEl.querySelector(".fa-fp-value");
  const boxToken = cardEl.querySelector(".fa-token-result");
  const elToken = cardEl.querySelector(".fa-token-code");
  const btnCopy = cardEl.querySelector(".fa-btn-copy-token");
  const listHubs = cardEl.querySelector(".fa-hubs-list");
  const elNoHubs = cardEl.querySelector(".fa-no-hubs");
  const tplHub = cardEl.querySelector(".tpl-fa-hub");
  const elFeedback = cardEl.querySelector(".fa-feedback");

  function showFeedback(msg, isError = false) {
    elFeedback.textContent = msg;
    elFeedback.className = `fa-feedback ${isError ? "texto-erro" : "texto-sucesso"}`;
    elFeedback.classList.remove("oculto");
    window.setTimeout(() => elFeedback.classList.add("oculto"), 4000);
  }

  function renderHubs(hubs = []) {
    listHubs.innerHTML = "";
    if (!hubs.length) {
      elNoHubs.classList.remove("oculto");
      return;
    }
    elNoHubs.classList.add("oculto");
    hubs.forEach((hub) => {
      const clone = tplHub.content.cloneNode(true);
      clone.querySelector(".fa-hub-name").textContent = hub.name || hub.id;
      clone.querySelector(".fa-hub-meta").textContent = `${hub.ip || ""} · ${hub.paired_at || ""}`;
      clone.querySelector(".fa-btn-revoke").addEventListener("click", async () => {
        const res = await window.Painel.rodarScript("fleet-agent", "revoke.sh", { HUB_ID: hub.id });
        if (res?.erro) return showFeedback(res.erro, true);
        loadStatus();
      });
      listHubs.appendChild(clone);
    });
  }

  async function loadStatus() {
    const res = await window.Painel.rodarScript("fleet-agent", "status.sh");
    if (res?.erro) return showFeedback(res.erro, true);
    let data = {};
    try { data = JSON.parse(res.saida || "{}"); } catch (_) {}

    bannerDep.classList.toggle("oculto", Boolean(data.avahi_installed));
    mdnsActive = Boolean(data.mdns_active);

    badgeMdns.textContent = mdnsActive ? tr("fa.active", "Active") : tr("fa.inactive", "Inactive");
    badgeMdns.className = `badge ${mdnsActive ? "badge-success" : "badge-muted"} fa-badge-mdns`;
    btnToggle.textContent = mdnsActive ? tr("fa.disable_mdns", "Disable mDNS") : tr("fa.enable_mdns", "Enable mDNS");
    elFp.textContent = data.tls_fingerprint || "unavailable";
    renderHubs(data.paired_hubs || []);
  }

  cardEl.querySelector(".fa-btn-refresh").addEventListener("click", loadStatus);
  cardEl.querySelector(".fa-btn-install-avahi").addEventListener("click", () => {
    window.Painel?.abrirTerminalComComando?.("apt-get update && apt-get install -y avahi-daemon avahi-utils");
  });

  btnToggle.addEventListener("click", async () => {
    btnToggle.disabled = true;
    const action = mdnsActive ? "disable" : "enable";
    const res = await window.Painel.rodarScript("fleet-agent", "mdns.sh", { ACTION: action });
    btnToggle.disabled = false;
    if (res?.erro) return showFeedback(res.erro, true);
    await loadStatus(); window.setTimeout(loadStatus, 400);
  });

  cardEl.querySelector(".fa-btn-gen-token").addEventListener("click", async () => {
    const res = await window.Painel.rodarScript("fleet-agent", "token.sh");
    if (res?.erro) return showFeedback(res.erro, true);
    let data = {};
    try { data = JSON.parse(res.saida || "{}"); } catch (_) {}
    if (data.token) {
      elToken.textContent = data.token;
      boxToken.classList.remove("oculto");
    }
  });

  btnCopy.addEventListener("click", async () => {
    if (!elToken.textContent) return;
    await navigator.clipboard.writeText(elToken.textContent);
    btnCopy.textContent = tr("fa.copied", "Copied!");
    window.setTimeout(() => { btnCopy.textContent = tr("fa.copy", "Copy"); }, 2000);
  });

  await loadStatus(); window.setTimeout(loadStatus, 400);
}
