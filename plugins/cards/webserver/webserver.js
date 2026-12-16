export async function iniciarCard(elementoCard, Painel) {
  const CARD_ID = "webserver";
  const tr = (k, fb) => window.Painel?.t?.(k, fb) || fb;

  const tbody = elementoCard.querySelector(".ws-lista");
  const msgVazio = elementoCard.querySelector(".ws-vazio");
  const msgFeedback = elementoCard.querySelector(".ws-feedback");
  const tplLinha = elementoCard.querySelector(".tpl-ws-linha");
  const btnAtualizar = elementoCard.querySelector(".ws-btn-atualizar");
  const btnAbrirInstalar = elementoCard.querySelector(".ws-btn-abrir-instalar");

  const modalInstalar = elementoCard.querySelector(".ws-modal-instalar");
  const btnsFecharInstalar = elementoCard.querySelectorAll(".ws-fechar-modal-instalar");
  const btnsInstSrv = elementoCard.querySelectorAll(".ws-btn-inst");

  const modalConfig = elementoCard.querySelector(".ws-modal-config");
  const cfgTitulo = elementoCard.querySelector(".ws-cfg-titulo");
  const cfgEstado = elementoCard.querySelector(".ws-cfg-estado");
  const cfgErro = elementoCard.querySelector(".ws-cfg-erro");
  const cfgOk = elementoCard.querySelector(".ws-cfg-ok");
  const btnsFecharConfig = elementoCard.querySelectorAll(".ws-fechar-modal-config");
  const btnsSrvAcao = elementoCard.querySelectorAll(".ws-srv-acao");
  const btnVerLogs = elementoCard.querySelector(".ws-btn-ver-logs");

  const tabs = elementoCard.querySelectorAll(".ws-tab");
  const paineis = elementoCard.querySelectorAll(".ws-tab-painel");

  const formGeral = elementoCard.querySelector(".ws-form-geral");
  const inputPorta = elementoCard.querySelector(".ws-input-porta");
  const inputRoot = elementoCard.querySelector(".ws-input-root");
  const inputDominio = elementoCard.querySelector(".ws-input-dominio");
  const inputIndex = elementoCard.querySelector(".ws-input-index");

  const formProxy = elementoCard.querySelector(".ws-form-proxy");
  const inputPxDominio = elementoCard.querySelector(".ws-input-px-dominio");
  const inputPxDestino = elementoCard.querySelector(".ws-input-px-destino");

  const formSsl = elementoCard.querySelector(".ws-form-ssl");
  const selectSslTipo = elementoCard.querySelector(".ws-select-ssl-tipo");
  const inputSslDominio = elementoCard.querySelector(".ws-input-ssl-dominio");
  const grupoSslEmail = elementoCard.querySelector(".ws-grupo-ssl-email");
  const inputSslEmail = elementoCard.querySelector(".ws-input-ssl-email");

  const phpInfo = elementoCard.querySelector(".ws-php-info");
  const btnInstalarPhp = elementoCard.querySelector(".ws-btn-instalar-php");
  const btnDesinstalar = elementoCard.querySelector(".ws-btn-desinstalar");

  const modalLogs = elementoCard.querySelector(".ws-modal-logs");
  const logsTitulo = elementoCard.querySelector(".ws-logs-titulo");
  const logsPre = elementoCard.querySelector(".ws-logs-pre");
  const btnRecarregarLogs = elementoCard.querySelector(".ws-btn-recarregar-logs");
  const btnsFecharLogs = elementoCard.querySelectorAll(".ws-fechar-modal-logs");

  let servidorAtual = null;
  let phpVersaoDetectada = "";
  let servidoresInstaladosIds = new Set();

  const COMANDOS_INSTALACAO = {
    nginx: "mkdir -p /var/www/nginx && printf '<h1>Nginx funcionando!</h1>\\n' > /var/www/nginx/index.html && DEBIAN_FRONTEND=noninteractive apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y nginx && sed -i 's|root /var/www/html;|root /var/www/nginx;|g' /etc/nginx/sites-available/default && systemctl enable --now nginx",
    apache2: "mkdir -p /var/www/apache2 && printf '<h1>Apache2 funcionando!</h1>\\n' > /var/www/apache2/index.html && DEBIAN_FRONTEND=noninteractive apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y apache2 && sed -i 's|DocumentRoot /var/www/html|DocumentRoot /var/www/apache2|g' /etc/apache2/sites-available/000-default.conf && systemctl enable --now apache2",
    openlitespeed: "DEBIAN_FRONTEND=noninteractive apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y curl && curl -fsSL https://litespeed.sh | bash && DEBIAN_FRONTEND=noninteractive apt-get install -y openlitespeed && systemctl enable --now lsws",
    lighttpd: "mkdir -p /var/www/lighttpd && printf '<h1>Lighttpd funcionando!</h1>\\n' > /var/www/lighttpd/index.html && DEBIAN_FRONTEND=noninteractive apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y lighttpd && sed -i 's|server.document-root = \"/var/www/html\"|server.document-root = \"/var/www/lighttpd\"|g' /etc/lighttpd/lighttpd.conf && systemctl enable --now lighttpd"
  };

  function exibirFeedback(texto, isErro = false) {
    msgFeedback.textContent = texto;
    msgFeedback.classList.remove("oculto", "texto-erro", "texto-sucesso");
    msgFeedback.classList.add(isErro ? "texto-erro" : "texto-sucesso");
    setTimeout(() => msgFeedback.classList.add("oculto"), 6000);
  }

  function exibirMsgModal(texto, isErro = false) {
    cfgErro.classList.add("oculto");
    cfgOk.classList.add("oculto");
    const alvo = isErro ? cfgErro : cfgOk;
    alvo.textContent = texto;
    alvo.classList.remove("oculto");
  }

  function selecionarAba(nomeAba) {
    tabs.forEach((t) => t.classList.toggle("active", t.dataset.tab === nomeAba));
    paineis.forEach((p) => p.classList.toggle("oculto", p.dataset.painel !== nomeAba));
    cfgErro.classList.add("oculto");
    cfgOk.classList.add("oculto");
  }

  function abrirModalConfig(srv) {
    servidorAtual = srv;
    cfgTitulo.textContent = srv.nome;
    cfgEstado.textContent = srv.ativo ? tr("ws.ativo_rodando", "Ativo (Rodando)") : tr("ws.parado", "Parado");
    inputPorta.value = srv.porta || 80;
    inputRoot.value = srv.document_root || `/var/www/${srv.id}`;
    inputDominio.value = srv.dominio_principal && srv.dominio_principal !== "_" && srv.dominio_principal !== "*" ? srv.dominio_principal : "";
    inputIndex.value = srv.arquivo_index || "index.php index.html";
    inputPxDominio.value = "";
    inputPxDestino.value = "";
    inputSslDominio.value = inputDominio.value;
    phpInfo.textContent = phpVersaoDetectada || tr("ws.nao_instalado", "Não instalado");
    selecionarAba("geral");
    modalConfig.classList.remove("oculto");
  }

  function fecharModalConfig() {
    modalConfig.classList.add("oculto");
    servidorAtual = null;
  }
  async function alternarServico(srv, acao) {
    const res = await Painel.rodarScript(CARD_ID, "controlar.sh", { SERVIDOR: srv.id, ACAO: acao });
    if (!res.ok) {
      if (!modalConfig.classList.contains("oculto")) exibirMsgModal(res.erro || `${tr('ws.erro_acao', 'Falha ao executar ação')} '${acao}'.`, true);
      else exibirFeedback(res.erro || `${tr('ws.erro_acao', 'Falha ao executar ação')} '${acao}'.`, true);
      return;
    }
    const msg = res.saida?.trim() || `${tr('ws.acao_ok_1', 'Ação')} '${acao}' ${tr('ws.acao_ok_2', 'concluída em')} ${srv.nome}.`;
    if (!modalConfig.classList.contains("oculto")) exibirMsgModal(msg, false);
    else exibirFeedback(msg, false);
    await carregarDados();
  }

  async function abrirLogs(srv) {
    logsTitulo.textContent = srv.nome;
    logsPre.textContent = tr("ws.logs_carregando", "Carregando logs...");
    modalLogs.classList.remove("oculto");
    const res = await Painel.rodarScript(CARD_ID, "logs.sh", { SERVIDOR: srv.id });
    logsPre.textContent = res.ok ? (res.saida || tr("ws.logs_vazio", "Nenhum registro de log encontrado.")) : (res.erro || tr("ws.logs_erro", "Erro ao ler logs."));
    logsPre.scrollTop = logsPre.scrollHeight;
  }

  async function carregarDados() {
    const res = await Painel.rodarScript(CARD_ID, "listar.sh");
    if (!res.ok) {
      exibirFeedback(res.erro || tr("ws.erro_listar", "Erro ao listar servidores web."), true);
      return;
    }
    let dados = { servidores: [], php_fpm: "" };
    try { dados = JSON.parse(res.saida || "{}"); } catch (_) {
      exibirFeedback(tr("ws.erro_listar_json", "Resposta inválida ao ler servidores web."), true);
      return;
    }
    phpVersaoDetectada = dados.php_fpm || "";
    const lista = Array.isArray(dados.servidores) ? dados.servidores : [];
    servidoresInstaladosIds = new Set(lista.map((s) => s.id));

    btnsInstSrv.forEach((btn) => {
      const jaTem = servidoresInstaladosIds.has(btn.dataset.srv);
      btn.disabled = jaTem;
      btn.textContent = jaTem ? tr("ws.btn_instalado", "Instalado") : tr("ws.btn_instalar", "Instalar");
    });

    if (servidorAtual) {
      const atualizado = lista.find((s) => s.id === servidorAtual.id);
      if (atualizado) {
        servidorAtual = atualizado;
        cfgEstado.textContent = atualizado.ativo ? tr("ws.ativo_rodando", "Ativo (Rodando)") : tr("ws.parado", "Parado");
      }
    }

    tbody.replaceChildren();
    if (lista.length === 0) { msgVazio.classList.remove("oculto"); return; }
    msgVazio.classList.add("oculto");

    for (const srv of lista) {
      const clone = tplLinha.content.cloneNode(true);
      const iconeWs = clone.querySelector(".item-icone-ws");
      if (srv.ativo) { iconeWs.classList.add("ativo"); iconeWs.title = tr("ws.ativo", "Ativo"); }
      else { iconeWs.title = tr("ws.parado", "Parado"); }

      const elNome = clone.querySelector(".item-nome");
      elNome.textContent = srv.nome;
      elNome.title = srv.nome;

      const elPorta = clone.querySelector(".item-porta");
      const textoPorta = `${tr("ws.porta_prefixo", "Porta")} ${srv.porta || 80}${srv.ssl_ativo ? " · HTTPS" : ""}`;
      elPorta.textContent = textoPorta;
      elPorta.title = textoPorta;

      const elVhosts = clone.querySelector(".item-vhosts");
      const qtd = Number(srv.vhosts_total || 1);
      const vhostLabel = srv.dominio_principal && srv.dominio_principal !== "_" && srv.dominio_principal !== "*"
        ? `${srv.dominio_principal}${qtd > 1 ? ` (+${qtd - 1})` : ""}`
        : `${qtd} ${qtd === 1 ? tr("ws.vhost_singular", "site / vhost") : tr("ws.vhost_plural", "sites / vhosts")}`;
      elVhosts.textContent = vhostLabel;
      elVhosts.title = vhostLabel;

      const elRoot = clone.querySelector(".item-root");
      elRoot.textContent = srv.document_root || `/var/www/${srv.id}`;
      elRoot.title = srv.document_root || `/var/www/${srv.id}`;

      const btnToggle = clone.querySelector(".item-btn-toggle");
      btnToggle.classList.add(srv.ativo ? "ligado" : "desligado");
      btnToggle.title = srv.ativo ? tr("ws.tip_parar", "Parar servidor") : tr("ws.tip_iniciar", "Iniciar servidor");
      btnToggle.addEventListener("click", () => alternarServico(srv, srv.ativo ? "stop" : "start"));

      clone.querySelector(".item-btn-config").addEventListener("click", () => abrirModalConfig(srv));
      tbody.appendChild(clone);
    }
  }

  btnAtualizar.addEventListener("click", carregarDados);
  btnAbrirInstalar.addEventListener("click", () => modalInstalar.classList.remove("oculto"));
  btnsFecharInstalar.forEach((b) => b.addEventListener("click", () => modalInstalar.classList.add("oculto")));

  btnsInstSrv.forEach((btn) => {
    btn.addEventListener("click", () => {
      const cmd = COMANDOS_INSTALACAO[btn.dataset.srv];
      if (cmd) { modalInstalar.classList.add("oculto"); Painel.abrirTerminalComComando(cmd); }
    });
  });

  tabs.forEach((t) => t.addEventListener("click", () => selecionarAba(t.dataset.tab)));
  btnsSrvAcao.forEach((btn) => btn.addEventListener("click", () => { if (servidorAtual) alternarServico(servidorAtual, btn.dataset.acao); }));
  btnVerLogs.addEventListener("click", () => { if (servidorAtual) abrirLogs(servidorAtual); });
  btnRecarregarLogs.addEventListener("click", () => { if (servidorAtual) abrirLogs(servidorAtual); });
  btnsFecharLogs.forEach((b) => b.addEventListener("click", () => modalLogs.classList.add("oculto")));
  btnsFecharConfig.forEach((b) => b.addEventListener("click", fecharModalConfig));

  selectSslTipo.addEventListener("change", () => {
    grupoSslEmail.classList.toggle("oculto", selectSslTipo.value !== "letsencrypt");
  });

  formGeral.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!servidorAtual) return;
    const res = await Painel.rodarScript(CARD_ID, "configurar.sh", {
      SERVIDOR: servidorAtual.id, PORTA: inputPorta.value.trim(), DOCUMENT_ROOT: inputRoot.value.trim(),
      DOMINIO: inputDominio.value.trim(), INDEX: inputIndex.value.trim()
    });
    if (!res.ok) { exibirMsgModal(res.erro || tr("ws.erro_cfg", "Erro ao aplicar configuração."), true); return; }
    exibirMsgModal(res.saida?.trim() || tr("ws.cfg_ok", "Configuração aplicada com sucesso."), false);
    await carregarDados();
  });

  formProxy.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!servidorAtual) return;
    const res = await Painel.rodarScript(CARD_ID, "proxy_reverso.sh", {
      SERVIDOR: servidorAtual.id, DOMINIO: inputPxDominio.value.trim(), DESTINO: inputPxDestino.value.trim()
    });
    if (!res.ok) { exibirMsgModal(res.erro || tr("ws.erro_proxy", "Erro ao criar proxy reverso."), true); return; }
    exibirMsgModal(res.saida?.trim() || tr("ws.proxy_ok", "Proxy reverso criado com sucesso."), false);
    await carregarDados();
  });

  formSsl.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!servidorAtual) return;
    const tipo = selectSslTipo.value;
    const dominio = inputSslDominio.value.trim();
    const email = inputSslEmail.value.trim();
    if (tipo === "letsencrypt") {
      modalConfig.classList.add("oculto");
      const pluginFlag = servidorAtual.id === "nginx" ? "--nginx" : (servidorAtual.id === "apache2" ? "--apache" : "--standalone");
      const emailArg = email ? `--email ${email}` : "--register-unsafely-without-email";
      Painel.abrirTerminalComComando(`DEBIAN_FRONTEND=noninteractive apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y certbot python3-certbot-nginx python3-certbot-apache && certbot ${pluginFlag} -d ${dominio} --non-interactive --agree-tos ${emailArg}`);
      return;
    }
    const res = await Painel.rodarScript(CARD_ID, "ssl.sh", { SERVIDOR: servidorAtual.id, DOMINIO: dominio });
    if (!res.ok) { exibirMsgModal(res.erro || tr("ws.erro_ssl", "Erro ao gerar certificado SSL."), true); return; }
    exibirMsgModal(res.saida?.trim() || tr("ws.ssl_ok", "Certificado SSL autoassinado configurado."), false);
    await carregarDados();
  });

  btnInstalarPhp.addEventListener("click", () => {
    modalConfig.classList.add("oculto");
    Painel.abrirTerminalComComando("DEBIAN_FRONTEND=noninteractive apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends php-fpm php-mysql php-curl php-mbstring php-xml");
  });

  btnDesinstalar.addEventListener("click", () => {
    if (!servidorAtual) return;
    if (!confirm(`${tr("ws.confirm_desinst_1", "Tem certeza que deseja desinstalar completamente o")} ${servidorAtual.nome} ${tr("ws.confirm_desinst_2", "e remover suas configurações residuais?")}`)) return;
    const id = servidorAtual.id;
    const unit = id === "openlitespeed" ? "lsws" : id;
    const extraClean = id === "lighttpd" ? "rm -rf /etc/lighttpd /usr/sbin/lighttpd" : (id === "nginx" ? "rm -rf /etc/nginx /usr/sbin/nginx" : (id === "apache2" ? "rm -rf /etc/apache2 /usr/sbin/apache2" : "rm -rf /usr/local/lsws"));
    fecharModalConfig();
    Painel.abrirTerminalComComando(`systemctl stop ${unit} 2>/dev/null || true; systemctl disable ${unit} 2>/dev/null || true; DEBIAN_FRONTEND=noninteractive apt-get remove --purge -y '${id}*' && DEBIAN_FRONTEND=noninteractive apt-get autoremove -y && ${extraClean} && systemctl daemon-reload`);
  });

  await carregarDados();
}
