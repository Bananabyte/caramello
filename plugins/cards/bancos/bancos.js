export async function iniciarCard(elementoCard, Painel) {
  const CARD_ID = "bancos";
  const tr = (k, fb) => window.Painel?.t?.(k, fb) || fb;

  const bannerDep = elementoCard.querySelector(".bc-banner-dep");
  const btnInstalarMaria = elementoCard.querySelector(".bc-btn-instalar-mariadb");
  const btnInstalarPgsql = elementoCard.querySelector(".bc-btn-instalar-pgsql");
  const btnInstalarRedis = elementoCard.querySelector(".bc-btn-instalar-redis");
  const conteudo = elementoCard.querySelector(".bc-conteudo");

  const tbodyMotores = elementoCard.querySelector(".bc-lista-motores");
  const tplMotor = elementoCard.querySelector(".tpl-bc-motor");

  const tbody = elementoCard.querySelector(".bc-lista");
  const msgVazio = elementoCard.querySelector(".bc-vazio");
  const msgFeedback = elementoCard.querySelector(".bc-feedback");
  const tplLinha = elementoCard.querySelector(".tpl-bc-linha");

  const btnNovoBanco = elementoCard.querySelector(".bc-btn-novo-banco");
  const btnNovoUsuario = elementoCard.querySelector(".bc-btn-novo-usuario");
  const btnAtualizar = elementoCard.querySelector(".bc-btn-atualizar");

  // Modal 1: Criar Banco
  const modalBanco = elementoCard.querySelector(".bc-modal-banco");
  const formBanco = elementoCard.querySelector(".bc-form-banco");
  const selectBancoMotor = elementoCard.querySelector(".bc-select-banco-motor");
  const inputBancoNome = elementoCard.querySelector(".bc-input-banco-nome");
  const selectBancoCharset = elementoCard.querySelector(".bc-select-banco-charset");
  const selectBancoCollate = elementoCard.querySelector(".bc-select-banco-collate");
  const inputBancoDono = elementoCard.querySelector(".bc-input-banco-dono");
  const grupoSenhaDono = elementoCard.querySelector(".bc-grupo-senha-dono");
  const inputBancoSenha = elementoCard.querySelector(".bc-input-banco-senha");
  const modalBancoErro = elementoCard.querySelector(".bc-modal-banco-erro");
  const btnSalvarBanco = elementoCard.querySelector(".bc-btn-salvar-banco");

  // Modal 2: Criar Usuário
  const modalUsuario = elementoCard.querySelector(".bc-modal-usuario");
  const formUsuario = elementoCard.querySelector(".bc-form-usuario");
  const selectUsrMotor = elementoCard.querySelector(".bc-select-usr-motor");
  const inputUsrNome = elementoCard.querySelector(".bc-input-usr-nome");
  const grupoUsrHost = elementoCard.querySelector(".bc-grupo-usr-host");
  const inputUsrHost = elementoCard.querySelector(".bc-input-usr-host");
  const inputUsrSenha = elementoCard.querySelector(".bc-input-usr-senha");
  const selectUsrBanco = elementoCard.querySelector(".bc-select-usr-banco");
  const selectUsrPriv = elementoCard.querySelector(".bc-select-usr-priv");
  const modalUsrErro = elementoCard.querySelector(".bc-modal-usr-erro");
  const btnSalvarUsr = elementoCard.querySelector(".bc-btn-salvar-usr");

  // Modal 3: Editar Banco (Charset/Collation + Usuários/Origem/Permissões)
  const modalEditar = elementoCard.querySelector(".bc-modal-editar");
  const editTitulo = elementoCard.querySelector(".bc-edit-titulo");
  const formEditCharset = elementoCard.querySelector(".bc-form-edit-charset");
  const selectEditCharset = elementoCard.querySelector(".bc-select-edit-charset");
  const selectEditCollate = elementoCard.querySelector(".bc-select-edit-collate");
  const notaPgsqlCharset = elementoCard.querySelector(".bc-nota-pgsql-charset");
  const btnSalvarCharset = elementoCard.querySelector(".bc-btn-salvar-charset");

  const tbodyPerms = elementoCard.querySelector(".bc-lista-perms");
  const tplPermLinha = elementoCard.querySelector(".tpl-bc-perm-linha");
  const msgPermsVazio = elementoCard.querySelector(".bc-perms-vazio");
  const formEditPerm = elementoCard.querySelector(".bc-form-edit-perm");
  const formPermTitulo = elementoCard.querySelector(".bc-form-perm-titulo");
  const inputPermUsr = elementoCard.querySelector(".bc-input-perm-usr");
  const grupoPermHost = elementoCard.querySelector(".bc-grupo-perm-host");
  const inputPermHost = elementoCard.querySelector(".bc-input-perm-host");
  const selectPermPriv = elementoCard.querySelector(".bc-select-perm-priv");
  const inputPermSenha = elementoCard.querySelector(".bc-input-perm-senha");
  const btnLimparPerm = elementoCard.querySelector(".bc-btn-limpar-perm");
  const btnSalvarPerm = elementoCard.querySelector(".bc-btn-salvar-perm");
  const modalEditMsg = elementoCard.querySelector(".bc-modal-edit-msg");

  let estadoMotores = {};
  let listaBancosAtual = [];
  let bancoEditando = null;

  const OPCOES_CHARSET = {
    mariadb: {
      charsets: [
        { valor: "utf8mb4", label: tr("bc.cs_utf8mb4", "utf8mb4 (UTF-8 Completo / Recomendado)") },
        { valor: "utf8", label: tr("bc.cs_utf8", "utf8 (UTF-8 Básico)") },
        { valor: "latin1", label: tr("bc.cs_latin1", "latin1 (ISO-8859-1)") }
      ],
      collations: {
        utf8mb4: [
          "utf8mb4_unicode_ci",
          "utf8mb4_general_ci",
          "utf8mb4_0900_ai_ci",
          "utf8mb4_bin"
        ],
        utf8: [
          "utf8_unicode_ci",
          "utf8_general_ci",
          "utf8_bin"
        ],
        latin1: [
          "latin1_swedish_ci",
          "latin1_general_ci",
          "latin1_bin"
        ]
      }
    },
    postgresql: {
      charsets: [
        { valor: "UTF8", label: tr("bc.cs_pg_utf8", "UTF8 (Unicode / Recomendado)") },
        { valor: "LATIN1", label: tr("bc.cs_pg_latin1", "LATIN1 (ISO-8859-1)") },
        { valor: "SQL_ASCII", label: "SQL_ASCII" }
      ],
      collations: {
        UTF8: ["pt_BR.UTF-8", "en_US.UTF-8", "C.UTF-8", "C"],
        LATIN1: ["C", "POSIX"],
        SQL_ASCII: ["C", "POSIX"]
      }
    }
  };

  function preencherSelectCharset(selectCs, selectCol, motor, csSelecionado = "", colSelecionado = "") {
    const cfg = OPCOES_CHARSET[motor] || OPCOES_CHARSET.mariadb;
    selectCs.replaceChildren();
    for (const c of cfg.charsets) {
      const opt = document.createElement("option");
      opt.value = c.valor;
      opt.textContent = c.label;
      selectCs.appendChild(opt);
    }
    if (csSelecionado && cfg.collations[csSelecionado]) {
      selectCs.value = csSelecionado;
    }
    preencherSelectCollate(selectCs, selectCol, motor, colSelecionado);
  }

  function preencherSelectCollate(selectCs, selectCol, motor, colSelecionado = "") {
    const cfg = OPCOES_CHARSET[motor] || OPCOES_CHARSET.mariadb;
    const cs = selectCs.value;
    const lista = cfg.collations[cs] || [];
    selectCol.replaceChildren();
    for (const col of lista) {
      const opt = document.createElement("option");
      opt.value = col;
      opt.textContent = col;
      selectCol.appendChild(opt);
    }
    if (colSelecionado && lista.includes(colSelecionado)) {
      selectCol.value = colSelecionado;
    }
  }

  function mostrarFeedback(texto, isErro = false) {
    msgFeedback.textContent = texto;
    msgFeedback.classList.remove("oculto", "texto-erro", "texto-sucesso");
    msgFeedback.classList.add(isErro ? "texto-erro" : "texto-sucesso");
    setTimeout(() => msgFeedback.classList.add("oculto"), 5500);
  }

  function mostrarMsgModalEditar(texto, isErro = false) {
    modalEditMsg.textContent = texto;
    modalEditMsg.classList.remove("oculto", "texto-erro", "texto-sucesso");
    modalEditMsg.classList.add(isErro ? "texto-erro" : "texto-sucesso");
  }

  async function controlarServico(motor, acao, botao) {
    botao.disabled = true;
    try {
      const res = await Painel.rodarScript(CARD_ID, "servico.sh", {
        MOTOR: motor,
        ACAO: acao
      });
      if (!res.ok) {
        mostrarFeedback(res.erro || `${tr("bc.erro_acao", "Erro ao executar ação em")} ${motor}.`, true);
        return;
      }
      mostrarFeedback(res.saida?.trim() || `${tr("bc.srv_atualizado", "Serviço atualizado:")} ${motor}`);
      await carregarDados();
    } finally {
      botao.disabled = false;
    }
  }

  async function limparCacheRedis(botao) {
    if (!confirm(tr("bc.confirm_flush", "ATENÇÃO: Deseja apagar TODAS as chaves em cache no Redis (FLUSHALL)?"))) return;
    botao.disabled = true;
    try {
      const res = await Painel.rodarScript(CARD_ID, "redis_flush.sh");
      if (!res.ok) {
        mostrarFeedback(res.erro || tr("bc.erro_flush", "Erro ao limpar cache do Redis."), true);
        return;
      }
      mostrarFeedback(res.saida?.trim() || tr("bc.flush_ok", "Cache Redis limpo."));
      await carregarDados();
    } finally {
      botao.disabled = false;
    }
  }

  async function removerBanco(banco, botao) {
    if (!confirm(`${tr('bc.confirm_remover_banco', 'ATENÇÃO: Deseja excluir permanentemente o banco')} '${banco.nome}' (${banco.motor_label || banco.motor})?`)) {
      return;
    }
    botao.disabled = true;
    try {
      const res = await Painel.rodarScript(CARD_ID, "remover_banco.sh", {
        MOTOR: banco.motor,
        BANCO: banco.nome
      });
      if (!res.ok) {
        mostrarFeedback(res.erro || tr("bc.erro_remover_banco", "Erro ao excluir banco."), true);
        return;
      }
      mostrarFeedback(res.saida?.trim() || `${tr('bc.banco_removido', 'Banco excluído:')} '${banco.nome}'`);
      await carregarDados();
    } finally {
      botao.disabled = false;
    }
  }

  function resetarFormPermissao() {
    formPermTitulo.textContent = tr("bc.sub_conceder_acesso", "Conceder ou Editar Acesso");
    inputPermUsr.value = "";
    inputPermUsr.readOnly = false;
    inputPermHost.value = "localhost";
    inputPermHost.readOnly = false;
    selectPermPriv.value = "ALL";
    inputPermSenha.value = "";
    btnLimparPerm.classList.add("oculto");
  }

  async function abrirModalEditarBanco(banco) {
    bancoEditando = banco;
    modalEditMsg.classList.add("oculto");
    resetarFormPermissao();
    const labelMotor = banco.motor_label || (banco.motor === "mariadb" ? "MariaDB" : "PostgreSQL");
    editTitulo.textContent = `${banco.nome} (${labelMotor})`;

    const ehPg = banco.motor === "postgresql";
    grupoPermHost.classList.toggle("oculto", ehPg);
    selectEditCharset.disabled = ehPg;
    selectEditCollate.disabled = ehPg;
    btnSalvarCharset.classList.toggle("oculto", ehPg);
    notaPgsqlCharset.classList.toggle("oculto", !ehPg);

    preencherSelectCharset(selectEditCharset, selectEditCollate, banco.motor);
    tbodyPerms.replaceChildren();
    msgPermsVazio.classList.add("oculto");

    modalEditar.classList.remove("oculto");
    await carregarDetalhesBanco(banco);
  }

  async function carregarDetalhesBanco(banco) {
    const res = await Painel.rodarScript(CARD_ID, "detalhes_banco.sh", {
      MOTOR: banco.motor,
      BANCO: banco.nome
    });

    if (!res.ok) {
      mostrarMsgModalEditar(res.erro || tr("bc.erro_detalhes", "Erro ao carregar detalhes do banco."), true);
      return;
    }

    let det = {};
    try {
      det = JSON.parse(res.saida || "{}");
    } catch (_) {
      mostrarMsgModalEditar(tr("bc.erro_detalhes_json", "Resposta inválida ao ler detalhes do banco."), true);
      return;
    }

    if (det.charset) {
      preencherSelectCharset(selectEditCharset, selectEditCollate, banco.motor, det.charset, det.collate || "");
    }

    const perms = det.permissoes || [];
    tbodyPerms.replaceChildren();

    if (perms.length === 0) {
      msgPermsVazio.classList.remove("oculto");
      return;
    }
    msgPermsVazio.classList.add("oculto");

    for (const p of perms) {
      const clone = tplPermLinha.content.cloneNode(true);
      const tdUsr = clone.querySelector(".perm-usuario");
      tdUsr.textContent = p.usuario;
      tdUsr.title = p.usuario;

      const tdHost = clone.querySelector(".perm-host");
      tdHost.textContent = p.host || "-";
      tdHost.title = p.host || "-";

      const badge = clone.querySelector(".perm-nivel");
      if (p.privilegio === "ALL") {
        badge.textContent = tr("bc.opt_priv_all", "Acesso Total (ALL)");
        badge.classList.add("badge-success");
      } else if (p.privilegio === "WRITE") {
        badge.textContent = tr("bc.opt_priv_write", "Escrita s/ Delete");
        badge.classList.add("badge-warning");
      } else {
        badge.textContent = tr("bc.opt_priv_select", "Somente Leitura");
        badge.classList.add("badge-muted");
      }

      const btnEditarPerm = clone.querySelector(".perm-btn-editar");
      btnEditarPerm.addEventListener("click", () => {
        formPermTitulo.textContent = `${tr("bc.sub_editando_perm", "Editando Permissão:")} ${p.usuario}`;
        inputPermUsr.value = p.usuario;
        inputPermUsr.readOnly = true;
        inputPermHost.value = p.host || "localhost";
        inputPermHost.readOnly = true;
        selectPermPriv.value = p.privilegio === "WRITE" ? "WRITE" : (p.privilegio === "SELECT" ? "SELECT" : "ALL");
        inputPermSenha.value = "";
        btnLimparPerm.classList.remove("oculto");
      });

      const btnRevogar = clone.querySelector(".perm-btn-revogar");
      btnRevogar.addEventListener("click", async () => {
        if (!confirm(`${tr('bc.confirm_revogar', 'Revogar todo o acesso de')} '${p.usuario}' ${tr('bc.ao_banco', 'ao banco')} '${banco.nome}'?`)) return;
        btnRevogar.disabled = true;
        try {
          const rRev = await Painel.rodarScript(CARD_ID, "remover_permissao.sh", {
            MOTOR: banco.motor,
            BANCO: banco.nome,
            USUARIO: p.usuario,
            HOST: p.host || "localhost"
          });
          if (!rRev.ok) {
            mostrarMsgModalEditar(rRev.erro || tr("bc.erro_revogar", "Erro ao revogar permissão."), true);
            return;
          }
          mostrarMsgModalEditar(rRev.saida?.trim() || tr("bc.perm_revogada", "Permissão revogada."));
          await carregarDetalhesBanco(banco);
        } finally {
          btnRevogar.disabled = false;
        }
      });

      tbodyPerms.appendChild(clone);
    }
  }

  function renderizarTabelaMotores() {
    tbodyMotores.replaceChildren();

    const lista = [
      {
        id: "mariadb",
        nome: "MariaDB / MySQL",
        cmdInstall: "apt update && apt install -y mariadb-server",
        dados: estadoMotores.mariadb || {}
      },
      {
        id: "postgresql",
        nome: "PostgreSQL",
        cmdInstall: "apt update && apt install -y postgresql",
        dados: estadoMotores.postgresql || {}
      },
      {
        id: "redis",
        nome: "Redis",
        cmdInstall: "apt update && apt install -y redis-server",
        dados: estadoMotores.redis || {}
      }
    ];

    for (const m of lista) {
      const clone = tplMotor.content.cloneNode(true);
      const iconeStatus = clone.querySelector(".item-motor-icone");
      const elNome = clone.querySelector(".srv-nome");
      const elInfo = clone.querySelector(".srv-info");

      const btnInstalar = clone.querySelector(".item-btn-instalar");
      const btnIniciar = clone.querySelector(".item-btn-iniciar");
      const btnReiniciar = clone.querySelector(".item-btn-reiniciar");
      const btnParar = clone.querySelector(".item-btn-parar");
      const btnFlush = clone.querySelector(".item-btn-flush");
      btnFlush.title = tr("bc.tip_flush", "Limpar cache Redis (FLUSHALL)");

      elNome.textContent = m.nome;

      if (!m.dados.instalado) {
        iconeStatus.classList.add("status-inativo");
        iconeStatus.title = tr("bc.nao_instalado", "Não instalado");
        elInfo.textContent = tr("bc.nao_instalado", "Não instalado");
        btnInstalar.classList.remove("oculto");
        btnInstalar.addEventListener("click", () => Painel.abrirTerminalComComando(m.cmdInstall));
      } else {
        if (m.dados.detalhe) {
          elInfo.textContent = m.dados.detalhe;
        } else {
          const infoPartes = [];
          if (m.dados.versao) infoPartes.push(m.dados.versao);
          if (m.dados.ativo && m.dados.porta) infoPartes.push(`:${m.dados.porta}`);
          if (m.id === "redis" && m.dados.ativo) {
            if (m.dados.memoria) infoPartes.push(m.dados.memoria);
            if (typeof m.dados.chaves === "number") infoPartes.push(`${m.dados.chaves} ${tr("bc.chaves", "chaves")}`);
          }
          elInfo.textContent = infoPartes.length > 0 ? infoPartes.join(" • ") : tr("bc.instalado", "Instalado");
        }

        if (m.dados.ativo) {
          iconeStatus.classList.add("status-ativo");
          iconeStatus.title = tr("bc.ativo", "Ativo");
          btnReiniciar.classList.remove("oculto");
          btnParar.classList.remove("oculto");
          btnReiniciar.addEventListener("click", () => controlarServico(m.id, "restart", btnReiniciar));
          btnParar.addEventListener("click", () => controlarServico(m.id, "stop", btnParar));

          if (m.id === "redis") {
            btnFlush.classList.remove("oculto");
            btnFlush.addEventListener("click", () => limparCacheRedis(btnFlush));
          }
        } else {
          iconeStatus.classList.add("status-inativo");
          iconeStatus.title = tr("bc.parado", "Parado / Inativo");
          btnIniciar.classList.remove("oculto");
          btnIniciar.addEventListener("click", () => controlarServico(m.id, "start", btnIniciar));
        }
      }

      tbodyMotores.appendChild(clone);
    }
  }

  function atualizarSelectBancosUsuario() {
    const motorSel = selectUsrMotor.value;
    grupoUsrHost.classList.toggle("oculto", motorSel === "postgresql");
    selectUsrBanco.replaceChildren();

    const filtrados = listaBancosAtual.filter((b) => b.motor === motorSel);
    if (filtrados.length === 0) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = tr("bc.nenhum_banco_motor", "(Nenhum banco criado neste motor)");
      selectUsrBanco.appendChild(opt);
      btnSalvarUsr.disabled = true;
      return;
    }

    btnSalvarUsr.disabled = false;
    for (const b of filtrados) {
      const opt = document.createElement("option");
      opt.value = b.nome;
      opt.textContent = b.nome;
      selectUsrBanco.appendChild(opt);
    }
  }

  async function carregarDados() {
    const res = await Painel.rodarScript(CARD_ID, "listar.sh");
    if (!res.ok) {
      mostrarFeedback(res.erro || tr("bc.erro_consultar", "Erro ao consultar bancos de dados."), true);
      return;
    }

    let dados = {};
    try {
      dados = JSON.parse(res.saida || "{}");
    } catch (_) {
      mostrarFeedback(tr("bc.erro_consultar_json", "Resposta inválida ao ler bancos de dados."), true);
      return;
    }

    const mSrc = dados.motores || dados;
    estadoMotores = {
      mariadb: mSrc.mariadb || {},
      postgresql: mSrc.postgresql || mSrc.postgres || {},
      redis: mSrc.redis || {}
    };

    listaBancosAtual = (dados.bancos || []).map((b) => ({
      ...b,
      motor: b.motor === "postgres" ? "postgresql" : b.motor,
      motor_label: b.motor_label || (b.motor === "mariadb" ? "MariaDB" : "PostgreSQL")
    }));

    const temMaria = Boolean(estadoMotores.mariadb?.instalado);
    const temPgsql = Boolean(estadoMotores.postgresql?.instalado);
    const temRedis = Boolean(estadoMotores.redis?.instalado);

    if (!temMaria && !temPgsql && !temRedis) {
      bannerDep.classList.remove("oculto");
      conteudo.classList.add("oculto");
      return;
    }

    bannerDep.classList.remove("oculto");
    bannerDep.classList.add("oculto");
    conteudo.classList.remove("oculto");

    renderizarTabelaMotores();

    const temSqlAtivo = Boolean(estadoMotores.mariadb?.ativo) || Boolean(estadoMotores.postgresql?.ativo);
    btnNovoBanco.disabled = !temSqlAtivo;
    btnNovoUsuario.disabled = !temSqlAtivo || listaBancosAtual.length === 0;

    tbody.replaceChildren();
    if (listaBancosAtual.length === 0) {
      msgVazio.classList.remove("oculto");
      return;
    }
    msgVazio.classList.add("oculto");

    for (const b of listaBancosAtual) {
      const clone = tplLinha.content.cloneNode(true);

      const badgeMotor = clone.querySelector(".item-motor");
      badgeMotor.textContent = b.motor_label;
      badgeMotor.classList.add(b.motor === "mariadb" ? "badge-warning" : "badge-success");

      const tdNome = clone.querySelector(".item-nome");
      tdNome.textContent = b.nome;
      tdNome.title = b.nome;

      clone.querySelector(".item-tam").textContent = b.tamanho || "-";

      const btnEditar = clone.querySelector(".item-btn-editar");
      btnEditar.title = tr("bc.tip_editar_banco", "Configurar Charset/Collation e Permissões");
      btnEditar.addEventListener("click", () => abrirModalEditarBanco(b));

      const btnRemover = clone.querySelector(".item-btn-remover");
      btnRemover.title = tr("bc.tip_remover_banco", "Excluir banco de dados");
      btnRemover.addEventListener("click", () => removerBanco(b, btnRemover));

      tbody.appendChild(clone);
    }
  }

  btnInstalarMaria.addEventListener("click", () => {
    Painel.abrirTerminalComComando("apt update && apt install -y mariadb-server");
  });

  btnInstalarPgsql.addEventListener("click", () => {
    Painel.abrirTerminalComComando("apt update && apt install -y postgresql");
  });

  btnInstalarRedis.addEventListener("click", () => {
    Painel.abrirTerminalComComando("apt update && apt install -y redis-server");
  });

  // Modal 1: Criar Banco
  btnNovoBanco.addEventListener("click", () => {
    modalBancoErro.classList.add("oculto");
    inputBancoNome.value = "";
    inputBancoDono.value = "";
    inputBancoSenha.value = "";
    grupoSenhaDono.classList.add("oculto");

    selectBancoMotor.replaceChildren();
    if (estadoMotores.mariadb?.ativo) {
      const opt = document.createElement("option");
      opt.value = "mariadb";
      opt.textContent = "MariaDB / MySQL";
      selectBancoMotor.appendChild(opt);
    }
    if (estadoMotores.postgresql?.ativo) {
      const opt = document.createElement("option");
      opt.value = "postgresql";
      opt.textContent = "PostgreSQL";
      selectBancoMotor.appendChild(opt);
    }

    preencherSelectCharset(selectBancoCharset, selectBancoCollate, selectBancoMotor.value || "mariadb");
    modalBanco.classList.remove("oculto");
  });

  selectBancoMotor.addEventListener("change", () => {
    preencherSelectCharset(selectBancoCharset, selectBancoCollate, selectBancoMotor.value);
  });

  selectBancoCharset.addEventListener("change", () => {
    preencherSelectCollate(selectBancoCharset, selectBancoCollate, selectBancoMotor.value);
  });

  inputBancoDono.addEventListener("input", () => {
    if (inputBancoDono.value.trim().length > 0) {
      grupoSenhaDono.classList.remove("oculto");
    } else {
      grupoSenhaDono.classList.add("oculto");
    }
  });

  for (const btn of elementoCard.querySelectorAll(".bc-fechar-modal-banco")) {
    btn.addEventListener("click", () => modalBanco.classList.add("oculto"));
  }

  formBanco.addEventListener("submit", async (e) => {
    e.preventDefault();
    modalBancoErro.classList.add("oculto");
    btnSalvarBanco.disabled = true;

    try {
      const res = await Painel.rodarScript(CARD_ID, "criar_banco.sh", {
        MOTOR: selectBancoMotor.value,
        BANCO: inputBancoNome.value.trim(),
        CHARSET: selectBancoCharset.value,
        COLLATE: selectBancoCollate.value,
        USUARIO: inputBancoDono.value.trim(),
        SENHA: inputBancoSenha.value
      });

      if (!res.ok) {
        modalBancoErro.textContent = res.erro || tr("bc.erro_criar_banco", "Erro ao criar banco de dados.");
        modalBancoErro.classList.remove("oculto");
        return;
      }

      modalBanco.classList.add("oculto");
      mostrarFeedback(res.saida?.trim() || tr("bc.banco_criado", "Banco de dados criado com sucesso."));
      await carregarDados();
    } finally {
      btnSalvarBanco.disabled = false;
    }
  });

  // Modal 2: Criar Usuário
  btnNovoUsuario.addEventListener("click", () => {
    modalUsrErro.classList.add("oculto");
    inputUsrNome.value = "";
    inputUsrHost.value = "localhost";
    inputUsrSenha.value = "";

    selectUsrMotor.replaceChildren();
    if (estadoMotores.mariadb?.ativo) {
      const opt = document.createElement("option");
      opt.value = "mariadb";
      opt.textContent = "MariaDB / MySQL";
      selectUsrMotor.appendChild(opt);
    }
    if (estadoMotores.postgresql?.ativo) {
      const opt = document.createElement("option");
      opt.value = "postgresql";
      opt.textContent = "PostgreSQL";
      selectUsrMotor.appendChild(opt);
    }

    atualizarSelectBancosUsuario();
    modalUsuario.classList.remove("oculto");
  });

  selectUsrMotor.addEventListener("change", atualizarSelectBancosUsuario);

  for (const btn of elementoCard.querySelectorAll(".bc-fechar-modal-usuario")) {
    btn.addEventListener("click", () => modalUsuario.classList.add("oculto"));
  }

  formUsuario.addEventListener("submit", async (e) => {
    e.preventDefault();
    modalUsrErro.classList.add("oculto");
    btnSalvarUsr.disabled = true;

    try {
      const res = await Painel.rodarScript(CARD_ID, "criar_usuario.sh", {
        MOTOR: selectUsrMotor.value,
        USUARIO: inputUsrNome.value.trim(),
        HOST: inputUsrHost.value.trim() || "localhost",
        SENHA: inputUsrSenha.value,
        BANCO: selectUsrBanco.value,
        PRIVILEGIO: selectUsrPriv.value
      });

      if (!res.ok) {
        modalUsrErro.textContent = res.erro || tr("bc.erro_config_usr", "Erro ao configurar usuário.");
        modalUsrErro.classList.remove("oculto");
        return;
      }

      modalUsuario.classList.add("oculto");
      mostrarFeedback(res.saida?.trim() || tr("bc.usr_aplicado", "Usuário e permissões aplicados."));
    } finally {
      btnSalvarUsr.disabled = false;
    }
  });

  // Modal 3: Editar Banco
  for (const btn of elementoCard.querySelectorAll(".bc-fechar-modal-editar")) {
    btn.addEventListener("click", () => modalEditar.classList.add("oculto"));
  }

  selectEditCharset.addEventListener("change", () => {
    if (!bancoEditando) return;
    preencherSelectCollate(selectEditCharset, selectEditCollate, bancoEditando.motor);
  });

  formEditCharset.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!bancoEditando || bancoEditando.motor !== "mariadb") return;
    btnSalvarCharset.disabled = true;

    try {
      const res = await Painel.rodarScript(CARD_ID, "alterar_banco.sh", {
        MOTOR: bancoEditando.motor,
        BANCO: bancoEditando.nome,
        CHARSET: selectEditCharset.value,
        COLLATE: selectEditCollate.value
      });

      if (!res.ok) {
        mostrarMsgModalEditar(res.erro || tr("bc.erro_charset", "Erro ao alterar Charset/Collation."), true);
        return;
      }
      mostrarMsgModalEditar(res.saida?.trim() || tr("bc.charset_ok", "Charset e Collation atualizados."));
    } finally {
      btnSalvarCharset.disabled = false;
    }
  });

  btnLimparPerm.addEventListener("click", resetarFormPermissao);

  formEditPerm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!bancoEditando) return;
    btnSalvarPerm.disabled = true;

    try {
      const res = await Painel.rodarScript(CARD_ID, "criar_usuario.sh", {
        MOTOR: bancoEditando.motor,
        USUARIO: inputPermUsr.value.trim(),
        HOST: inputPermHost.value.trim() || "localhost",
        SENHA: inputPermSenha.value,
        BANCO: bancoEditando.nome,
        PRIVILEGIO: selectPermPriv.value
      });

      if (!res.ok) {
        mostrarMsgModalEditar(res.erro || tr("bc.erro_salvar_perm", "Erro ao salvar permissão."), true);
        return;
      }

      mostrarMsgModalEditar(res.saida?.trim() || tr("bc.perm_salva", "Permissão salva com sucesso."));
      resetarFormPermissao();
      await carregarDetalhesBanco(bancoEditando);
    } finally {
      btnSalvarPerm.disabled = false;
    }
  });

  btnAtualizar.addEventListener("click", carregarDados);

  await carregarDados();
}
