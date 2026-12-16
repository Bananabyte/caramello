export async function iniciarCard(elementoCard, Painel) {
  const CARD_ID = "usuarios";
  const tr = (k, fb) => window.Painel?.t?.(k, fb) || fb;

  const bannerDep = elementoCard.querySelector(".usr-banner-dep");
  const msgDep = elementoCard.querySelector(".usr-msg-dep");
  const btnInstalarDep = elementoCard.querySelector(".usr-btn-instalar-dep");
  const conteudo = elementoCard.querySelector(".usr-conteudo");

  const elTotal = elementoCard.querySelector(".usr-total");
  const elAdmins = elementoCard.querySelector(".usr-admins");
  const elTotalGrupos = elementoCard.querySelector(".usr-total-grupos");

  const tbody = elementoCard.querySelector(".usr-lista");
  const msgVazio = elementoCard.querySelector(".usr-vazio");
  const msgFeedback = elementoCard.querySelector(".usr-feedback");
  const tplLinha = elementoCard.querySelector(".tpl-usr-linha");

  const btnGerenciarGrupos = elementoCard.querySelector(".usr-btn-gerenciar-grupos");
  const btnNovo = elementoCard.querySelector(".usr-btn-novo");
  const btnAtualizar = elementoCard.querySelector(".usr-btn-atualizar");

  // Modal 1: Criar Usuário
  const modalNovo = elementoCard.querySelector(".usr-modal-novo");
  const formNovo = elementoCard.querySelector(".usr-form-novo");
  const inputNovoNome = elementoCard.querySelector(".usr-input-novo-nome");
  const inputNovoSenha = elementoCard.querySelector(".usr-input-novo-senha");
  const selectNovoShell = elementoCard.querySelector(".usr-select-novo-shell");
  const inputNovoGrupos = elementoCard.querySelector(".usr-input-novo-grupos");
  const checkNovoSudo = elementoCard.querySelector(".usr-check-novo-sudo");
  const modalNovoErro = elementoCard.querySelector(".usr-modal-novo-erro");
  const btnCriar = elementoCard.querySelector(".usr-btn-criar");

  // Modal 2: Editar Usuário + Grupos Associados
  const modalEditar = elementoCard.querySelector(".usr-modal-editar");
  const formEditar = elementoCard.querySelector(".usr-form-editar");
  const editNomeTitulo = elementoCard.querySelector(".usr-edit-nome-titulo");
  const editNome = elementoCard.querySelector(".usr-edit-nome");
  const selectEditShell = elementoCard.querySelector(".usr-select-edit-shell");
  const checkEditSudo = elementoCard.querySelector(".usr-check-edit-sudo");
  const btnSalvarEdit = elementoCard.querySelector(".usr-btn-salvar-edit");

  const tbodyGassoc = elementoCard.querySelector(".usr-lista-gassoc");
  const tplGassoc = elementoCard.querySelector(".tpl-usr-grupo-assoc");
  const formAssocGrupo = elementoCard.querySelector(".usr-form-assoc-grupo");
  const selectGrupoDisponivel = elementoCard.querySelector(".usr-select-grupo-disponivel");
  const btnAssociarGrupo = elementoCard.querySelector(".usr-btn-associar-grupo");
  const modalEditMsg = elementoCard.querySelector(".usr-modal-edit-msg");

  // Modal 3: Gerenciar Grupos
  const modalGrupos = elementoCard.querySelector(".usr-modal-grupos");
  const formNovoGrupo = elementoCard.querySelector(".usr-form-novo-grupo");
  const inputGrupoNome = elementoCard.querySelector(".usr-input-grupo-nome");
  const inputGrupoGid = elementoCard.querySelector(".usr-input-grupo-gid");
  const btnCriarGrupo = elementoCard.querySelector(".usr-btn-criar-grupo");
  const tbodyGrupos = elementoCard.querySelector(".usr-lista-grupos");
  const tplGrupoItem = elementoCard.querySelector(".tpl-usr-grupo-item");
  const msgGruposVazio = elementoCard.querySelector(".usr-grupos-vazio");
  const modalGruposMsg = elementoCard.querySelector(".usr-modal-grupos-msg");

  // Modal 4: Alterar Senha
  const modalSenha = elementoCard.querySelector(".usr-modal-senha");
  const formSenha = elementoCard.querySelector(".usr-form-senha");
  const senhaNomeTitulo = elementoCard.querySelector(".usr-senha-nome-titulo");
  const senhaNome = elementoCard.querySelector(".usr-senha-nome");
  const inputNovaSenha = elementoCard.querySelector(".usr-input-nova-senha");
  const inputConfirmaSenha = elementoCard.querySelector(".usr-input-confirma-senha");
  const modalSenhaErro = elementoCard.querySelector(".usr-modal-senha-erro");
  const btnSalvarSenha = elementoCard.querySelector(".usr-btn-salvar-senha");

  let comandoInstalacao = "";
  let listaUsuariosAtual = [];
  let listaGruposAtual = [];
  let usuarioEmEdicao = "";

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

  function mostrarMsgModalGrupos(texto, isErro = false) {
    modalGruposMsg.textContent = texto;
    modalGruposMsg.classList.remove("oculto", "texto-erro", "texto-sucesso");
    modalGruposMsg.classList.add(isErro ? "texto-erro" : "texto-sucesso");
  }

  async function checarRequisitos() {
    const resp = await Painel.verificarDependencias(["useradd", "usermod", "chpasswd", "groupadd"]);
    const deps = resp?.dependencias || {};
    const faltando = Object.values(deps).filter((d) => !d.instalado);
    if (faltando.length > 0) {
      comandoInstalacao = faltando[0].comando_install || "apt update && apt install -y passwd";
      msgDep.textContent = `${tr('usr.dep_faltando_1', 'Ferramenta')} '${faltando[0].comando}' ${tr('usr.dep_faltando_2', 'não encontrada no sistema.')}`;
      bannerDep.classList.remove("oculto");
      conteudo.classList.add("oculto");
      return false;
    }
    bannerDep.classList.add("oculto");
    conteudo.classList.remove("oculto");
    return true;
  }

  function renderizarGruposDoUsuario(usuarioObj) {
    if (!usuarioObj) return;
    tbodyGassoc.replaceChildren();

    const primario = usuarioObj.grupo_primario || usuarioObj.usuario;
    const associados = new Set([primario]);

    const clonePrim = tplGassoc.content.cloneNode(true);
    clonePrim.querySelector(".gassoc-nome").textContent = primario;
    clonePrim.querySelector(".gassoc-tipo").textContent = tr("usr.vinc_primario", "Primário");
    clonePrim.querySelector(".gassoc-btn-desassociar").classList.add("oculto");
    tbodyGassoc.appendChild(clonePrim);

    const secunds = usuarioObj.grupos_secundarios || [];
    for (const grp of secunds) {
      if (!grp || grp === primario) continue;
      associados.add(grp);

      const clone = tplGassoc.content.cloneNode(true);
      clone.querySelector(".gassoc-nome").textContent = grp;
      clone.querySelector(".gassoc-tipo").textContent = grp === "sudo" || grp === "wheel" ? "Admin (sudo)" : tr("usr.vinc_secundario", "Secundário");

      const btnRem = clone.querySelector(".gassoc-btn-desassociar");
      btnRem.addEventListener("click", async () => {
        if (!confirm(`${tr('usr.confirm_desassoc_1', 'Desassociar o usuário')} '${usuarioObj.usuario}' ${tr('usr.confirm_desassoc_2', 'do grupo')} '${grp}'?`)) return;
        btnRem.disabled = true;
        try {
          const res = await Painel.rodarScript(CARD_ID, "gerenciar_membro_grupo.sh", {
            ACAO: "remover",
            USUARIO: usuarioObj.usuario,
            GRUPO: grp
          });
          if (!res.ok) {
            mostrarMsgModalEditar(res.erro || tr("usr.erro_desassoc", "Erro ao desassociar grupo."), true);
            return;
          }
          await carregarDados();
          const atualizado = listaUsuariosAtual.find((x) => x.usuario === usuarioObj.usuario);
          if (atualizado) {
            checkEditSudo.checked = Boolean(atualizado.sudo);
            renderizarGruposDoUsuario(atualizado);
          }
          mostrarMsgModalEditar(res.saida?.trim() || `${tr('usr.desassoc_ok', 'Usuário removido do grupo')} '${grp}'.`);
        } finally {
          btnRem.disabled = false;
        }
      });

      tbodyGassoc.appendChild(clone);
    }

    selectGrupoDisponivel.replaceChildren();
    const disponiveis = listaGruposAtual.filter((g) => !associados.has(g.nome));
    if (disponiveis.length === 0) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = tr("usr.nenhum_outro_grp", "(Nenhum outro grupo disponível)");
      selectGrupoDisponivel.appendChild(opt);
      btnAssociarGrupo.disabled = true;
    } else {
      btnAssociarGrupo.disabled = false;
      for (const g of disponiveis) {
        const opt = document.createElement("option");
        opt.value = g.nome;
        opt.textContent = `${g.nome} (GID ${g.gid})`;
        selectGrupoDisponivel.appendChild(opt);
      }
    }
  }

  function renderizarTabelaGruposSistema() {
    tbodyGrupos.replaceChildren();

    if (listaGruposAtual.length === 0) {
      msgGruposVazio.classList.remove("oculto");
      return;
    }
    msgGruposVazio.classList.add("oculto");

    for (const g of listaGruposAtual) {
      const clone = tplGrupoItem.content.cloneNode(true);
      const tdNome = clone.querySelector(".grp-nome");
      tdNome.textContent = g.nome;
      tdNome.title = g.nome;

      clone.querySelector(".grp-gid").textContent = String(g.gid);

      const membrosTxt = (g.membros && g.membros.length > 0) ? g.membros.join(", ") : "-";
      const tdMembros = clone.querySelector(".grp-membros");
      tdMembros.textContent = membrosTxt;
      tdMembros.title = membrosTxt;

      const btnExcluir = clone.querySelector(".grp-btn-remover");
      if (g.protegido) {
        btnExcluir.classList.add("oculto");
      } else {
        btnExcluir.addEventListener("click", async () => {
          if (!confirm(`${tr('usr.confirm_del_grp', 'Deseja realmente excluir o grupo')} '${g.nome}'?`)) return;
          btnExcluir.disabled = true;
          try {
            const res = await Painel.rodarScript(CARD_ID, "remover_grupo.sh", {
              GRUPO: g.nome
            });
            if (!res.ok) {
              mostrarMsgModalGrupos(res.erro || tr("usr.erro_del_grp", "Erro ao excluir grupo."), true);
              return;
            }
            await carregarDados();
            renderizarTabelaGruposSistema();
            mostrarMsgModalGrupos(res.saida?.trim() || `${tr('usr.del_grp_ok', 'Grupo excluído:')} '${g.nome}'`);
          } finally {
            btnExcluir.disabled = false;
          }
        });
      }

      tbodyGrupos.appendChild(clone);
    }
  }

  async function alternarBloqueio(u, botao) {
    const acao = u.bloqueado ? "desbloquear" : "bloquear";
    const acaoTxt = u.bloqueado ? tr("usr.confirm_bloq_desbloq", "desbloquear") : tr("usr.confirm_bloq_bloq", "bloquear");
    if (!confirm(`${tr('usr.confirm_bloq_msg', 'Deseja')} ${acaoTxt} ${tr('usr.confirm_bloq_usr', 'o usuário')} '${u.usuario}'?`)) return;

    botao.disabled = true;
    try {
      const res = await Painel.rodarScript(CARD_ID, "alternar_bloqueio.sh", {
        USUARIO: u.usuario,
        ACAO: acao
      });
      if (!res.ok) {
        mostrarFeedback(res.erro || tr("usr.erro_bloq", "Erro ao alterar bloqueio."), true);
        return;
      }
      mostrarFeedback(res.saida?.trim() || `${tr('usr.bloq_ok', 'Usuário atualizado:')} '${u.usuario}'`);
      await carregarDados();
    } finally {
      botao.disabled = false;
    }
  }

  async function removerUsuario(u, botao) {
    if (!confirm(`${tr('usr.confirm_del_usr_1', 'ATENÇÃO: Deseja excluir a conta')} '${u.usuario}'? ${tr('usr.confirm_del_usr_2', '(O diretório /home será preservado por segurança).')}`)) {
      return;
    }
    botao.disabled = true;
    try {
      const res = await Painel.rodarScript(CARD_ID, "remover_usuario.sh", {
        USUARIO: u.usuario
      });
      if (!res.ok) {
        mostrarFeedback(res.erro || tr("usr.erro_del_usr", "Erro ao remover usuário."), true);
        return;
      }
      mostrarFeedback(res.saida?.trim() || `${tr('usr.del_usr_ok', 'Usuário removido:')} '${u.usuario}'`);
      await carregarDados();
    } finally {
      botao.disabled = false;
    }
  }

  async function carregarDados() {
    const ok = await checarRequisitos();
    if (!ok) return;

    const res = await Painel.rodarScript(CARD_ID, "listar.sh");
    if (!res.ok) {
      mostrarFeedback(res.erro || tr("usr.erro_listar", "Erro ao listar usuários."), true);
      return;
    }

    let dados = {};
    try {
      dados = JSON.parse(res.saida || "{}");
    } catch (_) {
      mostrarFeedback(tr("usr.erro_listar_json", "Resposta inválida ao ler usuários."), true);
      return;
    }

    listaUsuariosAtual = dados.usuarios || [];
    listaGruposAtual = dados.grupos || [];

    const totalAdmins = listaUsuariosAtual.filter((u) => u.sudo).length;
    elTotal.textContent = String(listaUsuariosAtual.length);
    elAdmins.textContent = String(totalAdmins);
    elTotalGrupos.textContent = String(listaGruposAtual.length);

    tbody.replaceChildren();
    if (listaUsuariosAtual.length === 0) {
      msgVazio.classList.remove("oculto");
      return;
    }
    msgVazio.classList.add("oculto");

    for (const u of listaUsuariosAtual) {
      const clone = tplLinha.content.cloneNode(true);

      const iconeStatus = clone.querySelector(".item-status-icone");
      iconeStatus.classList.add(u.bloqueado ? "status-bloqueado" : "status-ativo");
      iconeStatus.title = u.bloqueado ? tr("usr.status_bloqueado", "Inativo (Bloqueado)") : tr("usr.status_ativo", "Ativo");

      const tdNome = clone.querySelector(".item-nome");
      tdNome.textContent = u.usuario;
      tdNome.title = `${u.usuario} (UID ${u.uid})`;

      const gruposStr = u.grupos.length > 0 ? u.grupos.join(", ") : "-";
      const tdGrupos = clone.querySelector(".item-grupos");
      tdGrupos.textContent = `${gruposStr} (${u.shell.split("/").pop()})`;
      tdGrupos.title = `${tr("usr.tip_grupos_prefixo", "Grupos:")} ${gruposStr} | Shell: ${u.shell}`;

      const badgeNivel = clone.querySelector(".item-nivel");
      badgeNivel.textContent = u.sudo ? tr("usr.nivel_admin", "Admin") : tr("usr.nivel_padrao", "Padrão");
      badgeNivel.classList.add(u.sudo ? "badge-warning" : "badge-muted");

      const btnEditar = clone.querySelector(".item-btn-editar");
      btnEditar.title = tr("usr.tip_editar", "Editar grupos, shell e sudo");
      btnEditar.addEventListener("click", () => {
        usuarioEmEdicao = u.usuario;
        modalEditMsg.classList.add("oculto");
        editNomeTitulo.textContent = u.usuario;
        editNome.value = u.usuario;
        selectEditShell.value = u.shell || "/bin/bash";
        checkEditSudo.checked = Boolean(u.sudo);
        renderizarGruposDoUsuario(u);
        modalEditar.classList.remove("oculto");
      });

      const btnSenha = clone.querySelector(".item-btn-senha");
      btnSenha.title = tr("usr.tip_senha", "Alterar senha");
      btnSenha.addEventListener("click", () => {
        modalSenhaErro.classList.add("oculto");
        senhaNomeTitulo.textContent = u.usuario;
        senhaNome.value = u.usuario;
        inputNovaSenha.value = "";
        inputConfirmaSenha.value = "";
        modalSenha.classList.remove("oculto");
      });

      const btnBloquear = clone.querySelector(".item-btn-bloquear");
      const iconeCadeado = clone.querySelector(".item-cadeado-icone");
      if (u.bloqueado) {
        btnBloquear.classList.add("estado-bloqueado");
        btnBloquear.title = tr("usr.tip_ativar", "Inativo (Bloqueado) — Clique para ativar");
        iconeCadeado.classList.remove("fa-lock-open");
        iconeCadeado.classList.add("fa-lock");
      } else {
        btnBloquear.classList.add("estado-ativo");
        btnBloquear.title = tr("usr.tip_bloquear", "Ativo — Clique para bloquear");
        iconeCadeado.classList.remove("fa-lock");
        iconeCadeado.classList.add("fa-lock-open");
      }
      btnBloquear.addEventListener("click", () => alternarBloqueio(u, btnBloquear));

      const btnRemover = clone.querySelector(".item-btn-remover");
      btnRemover.title = tr("usr.tip_remover", "Remover usuário");
      btnRemover.addEventListener("click", () => removerUsuario(u, btnRemover));

      tbody.appendChild(clone);
    }
  }

  btnInstalarDep.addEventListener("click", () => {
    if (comandoInstalacao) Painel.abrirTerminalComComando(comandoInstalacao);
  });

  // Modal 1: Criar Usuário
  btnNovo.addEventListener("click", () => {
    modalNovoErro.classList.add("oculto");
    inputNovoNome.value = "";
    inputNovoSenha.value = "";
    inputNovoGrupos.value = "";
    selectNovoShell.value = "/bin/bash";
    checkNovoSudo.checked = false;
    modalNovo.classList.remove("oculto");
  });

  for (const btn of elementoCard.querySelectorAll(".usr-fechar-modal-novo")) {
    btn.addEventListener("click", () => modalNovo.classList.add("oculto"));
  }

  formNovo.addEventListener("submit", async (e) => {
    e.preventDefault();
    modalNovoErro.classList.add("oculto");
    btnCriar.disabled = true;

    try {
      const res = await Painel.rodarScript(CARD_ID, "criar_usuario.sh", {
        USUARIO: inputNovoNome.value.trim(),
        SENHA: inputNovoSenha.value,
        SHELL: selectNovoShell.value,
        GRUPOS: inputNovoGrupos.value.trim(),
        SUDO: checkNovoSudo.checked ? "1" : "0"
      });

      if (!res.ok) {
        modalNovoErro.textContent = res.erro || tr("usr.erro_criar_usr", "Erro ao criar usuário.");
        modalNovoErro.classList.remove("oculto");
        return;
      }

      modalNovo.classList.add("oculto");
      mostrarFeedback(res.saida?.trim() || tr("usr.criar_usr_ok", "Usuário criado com sucesso."));
      await carregarDados();
    } finally {
      btnCriar.disabled = false;
    }
  });

  // Modal 2: Editar Usuário (Shell/Sudo + Associar Grupo)
  for (const btn of elementoCard.querySelectorAll(".usr-fechar-modal-editar")) {
    btn.addEventListener("click", () => modalEditar.classList.add("oculto"));
  }

  formEditar.addEventListener("submit", async (e) => {
    e.preventDefault();
    btnSalvarEdit.disabled = true;

    try {
      const res = await Painel.rodarScript(CARD_ID, "editar_usuario.sh", {
        USUARIO: editNome.value,
        SHELL: selectEditShell.value,
        SUDO: checkEditSudo.checked ? "1" : "0"
      });

      if (!res.ok) {
        mostrarMsgModalEditar(res.erro || tr("usr.erro_edit_usr", "Erro ao atualizar usuário."), true);
        return;
      }

      await carregarDados();
      const atualizado = listaUsuariosAtual.find((x) => x.usuario === editNome.value);
      if (atualizado) renderizarGruposDoUsuario(atualizado);
      mostrarMsgModalEditar(res.saida?.trim() || tr("usr.edit_usr_ok", "Shell e privilégio sudo atualizados."));
    } finally {
      btnSalvarEdit.disabled = false;
    }
  });

  formAssocGrupo.addEventListener("submit", async (e) => {
    e.preventDefault();
    const grupoSel = selectGrupoDisponivel.value;
    if (!grupoSel || !usuarioEmEdicao) return;
    btnAssociarGrupo.disabled = true;

    try {
      const res = await Painel.rodarScript(CARD_ID, "gerenciar_membro_grupo.sh", {
        ACAO: "adicionar",
        USUARIO: usuarioEmEdicao,
        GRUPO: grupoSel
      });

      if (!res.ok) {
        mostrarMsgModalEditar(res.erro || tr("usr.erro_assoc_grp", "Erro ao associar usuário ao grupo."), true);
        return;
      }

      await carregarDados();
      const atualizado = listaUsuariosAtual.find((x) => x.usuario === usuarioEmEdicao);
      if (atualizado) {
        checkEditSudo.checked = Boolean(atualizado.sudo);
        renderizarGruposDoUsuario(atualizado);
      }
      mostrarMsgModalEditar(res.saida?.trim() || `${tr('usr.assoc_grp_ok', 'Usuário associado ao grupo')} '${grupoSel}'.`);
    } finally {
      btnAssociarGrupo.disabled = false;
    }
  });

  // Modal 3: Gerenciar Grupos
  btnGerenciarGrupos.addEventListener("click", () => {
    modalGruposMsg.classList.add("oculto");
    inputGrupoNome.value = "";
    inputGrupoGid.value = "";
    renderizarTabelaGruposSistema();
    modalGrupos.classList.remove("oculto");
  });

  for (const btn of elementoCard.querySelectorAll(".usr-fechar-modal-grupos")) {
    btn.addEventListener("click", () => modalGrupos.classList.add("oculto"));
  }

  formNovoGrupo.addEventListener("submit", async (e) => {
    e.preventDefault();
    btnCriarGrupo.disabled = true;

    try {
      const res = await Painel.rodarScript(CARD_ID, "criar_grupo.sh", {
        GRUPO: inputGrupoNome.value.trim(),
        GID: inputGrupoGid.value.trim()
      });

      if (!res.ok) {
        mostrarMsgModalGrupos(res.erro || tr("usr.erro_criar_grp", "Erro ao criar grupo."), true);
        return;
      }

      inputGrupoNome.value = "";
      inputGrupoGid.value = "";
      await carregarDados();
      renderizarTabelaGruposSistema();
      mostrarMsgModalGrupos(res.saida?.trim() || tr("usr.criar_grp_ok", "Grupo criado com sucesso."));
    } finally {
      btnCriarGrupo.disabled = false;
    }
  });

  // Modal 4: Alterar Senha
  for (const btn of elementoCard.querySelectorAll(".usr-fechar-modal-senha")) {
    btn.addEventListener("click", () => modalSenha.classList.add("oculto"));
  }

  formSenha.addEventListener("submit", async (e) => {
    e.preventDefault();
    modalSenhaErro.classList.add("oculto");

    if (inputNovaSenha.value !== inputConfirmaSenha.value) {
      modalSenhaErro.textContent = tr("usr.erro_senha_diff", "As senhas digitadas não conferem.");
      modalSenhaErro.classList.remove("oculto");
      return;
    }

    btnSalvarSenha.disabled = true;
    try {
      const res = await Painel.rodarScript(CARD_ID, "alterar_senha.sh", {
        USUARIO: senhaNome.value,
        SENHA: inputNovaSenha.value
      });

      if (!res.ok) {
        modalSenhaErro.textContent = res.erro || tr("usr.erro_senha", "Erro ao alterar senha.");
        modalSenhaErro.classList.remove("oculto");
        return;
      }

      modalSenha.classList.add("oculto");
      mostrarFeedback(res.saida?.trim() || tr("usr.senha_ok", "Senha alterada com sucesso."));
    } finally {
      btnSalvarSenha.disabled = false;
    }
  });

  btnAtualizar.addEventListener("click", carregarDados);

  await carregarDados();
}
