export async function iniciarCard(elementoCard, Painel) {
  const CARD_ID = "shares";
  const tr = (k, fb) => window.Painel?.t?.(k, fb) || fb;
  const traduzirPerm = (v) => ({
    "Autenticado (RW)": tr("sh.perm_auth_rw", "Autenticado (RW)"),
    "Autenticado (RO)": tr("sh.perm_auth_ro", "Autenticado (RO)"),
    "Público (RW)": tr("sh.perm_pub_rw", "Público (RW)"),
    "Público (RO)": tr("sh.perm_pub_ro", "Público (RO)")
  }[v] || v);

  const bannerTotal = elementoCard.querySelector(".sh-banner-dep-total");
  const btnInstalarSmb = elementoCard.querySelector(".sh-btn-instalar-smb");
  const btnInstalarNfs = elementoCard.querySelector(".sh-btn-instalar-nfs");
  const btnInstalarSmbInline = elementoCard.querySelector(".sh-btn-instalar-smb-inline");
  const btnInstalarNfsInline = elementoCard.querySelector(".sh-btn-instalar-nfs-inline");

  const conteudo = elementoCard.querySelector(".sh-conteudo");
  const badgeSmb = elementoCard.querySelector(".sh-badge-smb");
  const badgeNfs = elementoCard.querySelector(".sh-badge-nfs");
  const btnUsuarioSmb = elementoCard.querySelector(".sh-btn-usuario-smb");
  const btnNovo = elementoCard.querySelector(".sh-btn-novo");
  const btnAtualizar = elementoCard.querySelector(".sh-btn-atualizar");

  const tbody = elementoCard.querySelector(".sh-lista");
  const msgVazio = elementoCard.querySelector(".sh-vazio");
  const msgFeedback = elementoCard.querySelector(".sh-feedback");
  const tplLinha = elementoCard.querySelector(".tpl-sh-linha");

  // Modal Criar / Editar Share
  const modalNovo = elementoCard.querySelector(".sh-modal-novo");
  const tituloModalNovo = elementoCard.querySelector(".sh-modal-novo-titulo");
  const btnSalvarNovo = elementoCard.querySelector(".sh-btn-salvar-novo");
  const formNovo = elementoCard.querySelector(".sh-form-novo");
  const selectProto = elementoCard.querySelector(".sh-select-protocolo");
  const inputCaminho = elementoCard.querySelector(".sh-input-caminho");
  const camposSamba = elementoCard.querySelector(".sh-campos-samba");
  const inputSmbNome = elementoCard.querySelector(".sh-input-smb-nome");
  const selectSmbAcesso = elementoCard.querySelector(".sh-select-smb-acesso");
  const grupoSmbUsuarios = elementoCard.querySelector(".sh-grupo-smb-usuarios");
  const inputSmbUsuarios = elementoCard.querySelector(".sh-input-smb-usuarios");
  const grupoSmbGrupos = elementoCard.querySelector(".sh-grupo-smb-grupos");
  const selectSmbGrupos = elementoCard.querySelector(".sh-select-smb-grupos");
  const inputSmbDono = elementoCard.querySelector(".sh-input-smb-dono");
  const camposNfs = elementoCard.querySelector(".sh-campos-nfs");
  const inputNfsRede = elementoCard.querySelector(".sh-input-nfs-rede");
  const selectNfsPerm = elementoCard.querySelector(".sh-select-nfs-perm");
  const erroNovo = elementoCard.querySelector(".sh-modal-novo-erro");
  const btnsFecharNovo = elementoCard.querySelectorAll(".sh-fechar-modal-novo");

  // Modal Usuário SMB
  const modalUsuario = elementoCard.querySelector(".sh-modal-usuario");
  const formUsuario = elementoCard.querySelector(".sh-form-usuario");
  const selectSmbUser = elementoCard.querySelector(".sh-select-smb-user");
  const inputSmbSenha = elementoCard.querySelector(".sh-input-smb-senha");
  const erroUsuario = elementoCard.querySelector(".sh-modal-usuario-erro");
  const btnsFecharUsuario = elementoCard.querySelectorAll(".sh-fechar-modal-usuario");

  let estadoDeps = {
    smbInstalado: false,
    nfsInstalado: false,
    cmdSmb: "DEBIAN_FRONTEND=noninteractive apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y samba",
    cmdNfs: "DEBIAN_FRONTEND=noninteractive apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y nfs-kernel-server"
  };

  let usuariosDisponiveis = [];
  let gruposDisponiveis = [];
  let edicaoAtual = null;

  function exibirFeedback(texto, isErro = false) {
    msgFeedback.textContent = texto;
    msgFeedback.classList.remove("oculto", "texto-erro", "texto-sucesso");
    msgFeedback.classList.add(isErro ? "texto-erro" : "texto-sucesso");
    setTimeout(() => {
      msgFeedback.classList.add("oculto");
    }, 6000);
  }

  function atualizarBadgeServico(badge, instalado, ativo) {
    badge.classList.remove("badge-success", "badge-warning", "badge-danger", "badge-muted");
    if (!instalado) {
      badge.textContent = tr("sh.nao_instalado", "Não instalado");
      badge.classList.add("badge-muted");
    } else if (ativo) {
      badge.textContent = tr("sh.ativo", "Ativo");
      badge.classList.add("badge-success");
    } else {
      badge.textContent = tr("sh.parado", "Parado");
      badge.classList.add("badge-warning");
    }
  }

  function preencherSelectGrupos(selecionado = "") {
    selectSmbGrupos.replaceChildren();
    const optVazio = document.createElement("option");
    optVazio.value = "";
    optVazio.textContent = tr("sh.opt_nenhum_grupo", "Nenhum (somente usuários listados)");
    selectSmbGrupos.appendChild(optVazio);

    const lista = [...gruposDisponiveis];
    if (selecionado && !lista.includes(selecionado)) {
      lista.unshift(selecionado);
    }

    for (const g of lista) {
      const opt = document.createElement("option");
      opt.value = g;
      opt.textContent = `@${g}`;
      selectSmbGrupos.appendChild(opt);
    }

    selectSmbGrupos.value = selecionado || "";
  }

  function preencherSelectUsuarios() {
    selectSmbUser.replaceChildren();
    if (usuariosDisponiveis.length === 0) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = tr("sh.nenhum_usr", "Nenhum usuário Linux encontrado");
      selectSmbUser.appendChild(opt);
      return;
    }

    for (const u of usuariosDisponiveis) {
      const opt = document.createElement("option");
      opt.value = u.nome;
      opt.textContent = u.smb_ativo ? `${u.nome} ${tr("sh.smb_ativo_tag", "(SMB ativo)")}` : u.nome;
      selectSmbUser.appendChild(opt);
    }
  }

  async function checarRequisitos() {
    const resp = await Painel.verificarDependencias(["smbd", "exportfs"]);
    const depSmb = resp?.dependencias?.smbd;
    const depNfs = resp?.dependencias?.exportfs;

    estadoDeps.smbInstalado = Boolean(depSmb?.instalado);
    estadoDeps.nfsInstalado = Boolean(depNfs?.instalado);
    if (depSmb?.comando_install) estadoDeps.cmdSmb = depSmb.comando_install;
    if (depNfs?.comando_install) estadoDeps.cmdNfs = depNfs.comando_install;

    if (!estadoDeps.smbInstalado && !estadoDeps.nfsInstalado) {
      bannerTotal.classList.remove("oculto");
      conteudo.classList.add("oculto");
      return false;
    }

    bannerTotal.classList.add("oculto");
    conteudo.classList.remove("oculto");

    if (estadoDeps.smbInstalado) {
      btnUsuarioSmb.classList.remove("oculto");
      btnInstalarSmbInline.classList.add("oculto");
    } else {
      btnUsuarioSmb.classList.add("oculto");
      btnInstalarSmbInline.classList.remove("oculto");
    }

    if (estadoDeps.nfsInstalado) {
      btnInstalarNfsInline.classList.add("oculto");
    } else {
      btnInstalarNfsInline.classList.remove("oculto");
    }

    return true;
  }

  function atualizarCamposModalNovo() {
    const proto = selectProto.value;
    if (proto === "samba") {
      camposSamba.classList.remove("oculto");
      camposNfs.classList.add("oculto");
    } else {
      camposSamba.classList.add("oculto");
      camposNfs.classList.remove("oculto");
    }

    const acesso = selectSmbAcesso.value;
    if (acesso.startsWith("guest_")) {
      grupoSmbUsuarios.classList.add("oculto");
      grupoSmbGrupos.classList.add("oculto");
    } else {
      grupoSmbUsuarios.classList.remove("oculto");
      grupoSmbGrupos.classList.remove("oculto");
    }
  }

  function abrirModalNovo(itemEdicao = null) {
    formNovo.reset();
    erroNovo.classList.add("oculto");
    edicaoAtual = itemEdicao;

    const optSmb = selectProto.querySelector('option[value="samba"]');
    const optNfs = selectProto.querySelector('option[value="nfs"]');
    if (optSmb) optSmb.disabled = !estadoDeps.smbInstalado;
    if (optNfs) optNfs.disabled = !estadoDeps.nfsInstalado;

    if (itemEdicao) {
      tituloModalNovo.textContent = `${tr("sh.modal_edit_titulo", "Editar Compartilhamento")} (${itemEdicao.protocolo === "samba" ? "SMB" : "NFS"})`;
      btnSalvarNovo.textContent = tr("sh.btn_salvar_alt", "Salvar Alterações");
      selectProto.value = itemEdicao.protocolo;
      selectProto.disabled = true;
      inputCaminho.value = itemEdicao.caminho;

      if (itemEdicao.protocolo === "samba") {
        inputSmbNome.value = itemEdicao.nome;
        inputSmbNome.disabled = true;
        selectSmbAcesso.value = itemEdicao.acesso_codigo || "usuario_rw";
        inputSmbUsuarios.value = itemEdicao.usuarios || "";
        const primeiroGrupo = (itemEdicao.grupos || "").split(",")[0].trim();
        preencherSelectGrupos(primeiroGrupo);
        inputSmbDono.value = "";
      } else {
        inputNfsRede.value = itemEdicao.nome;
        selectNfsPerm.value = itemEdicao.modo_nfs || "rw";
      }
    } else {
      tituloModalNovo.textContent = tr("sh.modal_novo_titulo", "Novo Compartilhamento");
      btnSalvarNovo.textContent = tr("sh.btn_criar", "Criar Compartilhamento");
      selectProto.disabled = false;
      inputSmbNome.disabled = false;
      selectProto.value = estadoDeps.smbInstalado ? "samba" : "nfs";
      preencherSelectGrupos("");
    }

    atualizarCamposModalNovo();
    modalNovo.classList.remove("oculto");
  }

  function fecharModalNovo() {
    modalNovo.classList.add("oculto");
    edicaoAtual = null;
  }

  function abrirModalUsuario() {
    formUsuario.reset();
    erroUsuario.classList.add("oculto");
    preencherSelectUsuarios();
    modalUsuario.classList.remove("oculto");
  }

  function fecharModalUsuario() {
    modalUsuario.classList.add("oculto");
  }

  async function removerShare(share, botao) {
    const desc = share.protocolo === "samba" ? `Samba [${share.nome}]` : `NFS ${share.caminho} (${share.nome})`;
    if (!confirm(`${tr("sh.confirm_remover", "Deseja realmente remover o compartilhamento")} ${desc}?`)) return;

    botao.disabled = true;
    try {
      const script = share.protocolo === "samba" ? "remover_samba.sh" : "remover_nfs.sh";
      const params = share.protocolo === "samba"
        ? { NOME: share.nome }
        : { CAMINHO: share.caminho, REDE: share.nome };

      const res = await Painel.rodarScript(CARD_ID, script, params);
      if (!res.ok) {
        exibirFeedback(res.erro || tr("sh.erro_remover", "Falha ao remover compartilhamento."), true);
        return;
      }
      exibirFeedback(res.saida?.trim() || tr("sh.removido_ok", "Compartilhamento removido com sucesso."));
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
      exibirFeedback(res.erro || tr("sh.erro_listar", "Erro ao listar compartilhamentos."), true);
      return;
    }

    let dados = { samba_ativo: false, nfs_ativo: false, usuarios_sistema: [], grupos_sistema: [], shares: [] };
    try {
      dados = JSON.parse(res.saida || "{}");
    } catch (_) {
      exibirFeedback(tr("sh.erro_listar_json", "Resposta inválida ao ler compartilhamentos."), true);
      return;
    }

    usuariosDisponiveis = Array.isArray(dados.usuarios_sistema) ? dados.usuarios_sistema : [];
    gruposDisponiveis = Array.isArray(dados.grupos_sistema) ? dados.grupos_sistema : [];
    atualizarBadgeServico(badgeSmb, estadoDeps.smbInstalado, Boolean(dados.samba_ativo));
    atualizarBadgeServico(badgeNfs, estadoDeps.nfsInstalado, Boolean(dados.nfs_ativo));

    const lista = Array.isArray(dados.shares) ? dados.shares : [];
    tbody.replaceChildren();

    if (lista.length === 0) {
      msgVazio.classList.remove("oculto");
      return;
    }
    msgVazio.classList.add("oculto");

    for (const item of lista) {
      const clone = tplLinha.content.cloneNode(true);

      const badgeProto = clone.querySelector(".item-proto");
      badgeProto.textContent = item.protocolo === "samba" ? "SMB" : "NFS";
      badgeProto.classList.add(item.protocolo === "samba" ? "badge-success" : "badge-warning");

      const elNome = clone.querySelector(".item-nome");
      elNome.textContent = item.nome;
      elNome.title = item.nome;

      const elCaminho = clone.querySelector(".item-caminho");
      elCaminho.textContent = item.caminho;
      elCaminho.title = item.caminho;

      const elPerm = clone.querySelector(".item-perm");
      elPerm.textContent = traduzirPerm(item.permissao);
      elPerm.title = traduzirPerm(item.permissao);

      const elDetalhe = clone.querySelector(".item-detalhe-acesso");
      elDetalhe.textContent = item.detalhe_acesso || "";
      elDetalhe.title = item.detalhe_acesso || "";

      const btnEditar = clone.querySelector(".item-btn-editar");
      btnEditar.title = tr("sh.tip_editar", "Editar compartilhamento e permissões");
      btnEditar.addEventListener("click", () => abrirModalNovo(item));

      const btnRemover = clone.querySelector(".item-btn-remover");
      btnRemover.title = tr("sh.tip_remover", "Remover compartilhamento");
      btnRemover.addEventListener("click", () => removerShare(item, btnRemover));

      tbody.appendChild(clone);
    }
  }

  formNovo.addEventListener("submit", async (e) => {
    e.preventDefault();
    erroNovo.classList.add("oculto");

    const proto = selectProto.value;
    const caminho = inputCaminho.value.trim();

    if (!caminho.startsWith("/")) {
      erroNovo.textContent = tr("sh.erro_caminho", "Informe um caminho absoluto válido (ex: /srv/arquivos).");
      erroNovo.classList.remove("oculto");
      return;
    }

    let script = "";
    let params = {};

    if (proto === "samba") {
      const nome = inputSmbNome.value.trim();
      if (!nome) {
        erroNovo.textContent = tr("sh.erro_nome_smb", "Informe o nome do compartilhamento Samba.");
        erroNovo.classList.remove("oculto");
        return;
      }
      script = "salvar_samba.sh";
      params = {
        NOME: nome,
        CAMINHO: caminho,
        ACESSO: selectSmbAcesso.value,
        USUARIOS: inputSmbUsuarios.value.trim(),
        GRUPOS: selectSmbGrupos.value.trim(),
        DONO: inputSmbDono.value.trim()
      };
    } else {
      const rede = inputNfsRede.value.trim() || "*";
      script = "salvar_nfs.sh";
      params = {
        CAMINHO: caminho,
        REDE: rede,
        PERMISSAO: selectNfsPerm.value,
        CAMINHO_ANTIGO: edicaoAtual && edicaoAtual.protocolo === "nfs" ? edicaoAtual.caminho : "",
        REDE_ANTIGA: edicaoAtual && edicaoAtual.protocolo === "nfs" ? edicaoAtual.nome : ""
      };
    }

    const res = await Painel.rodarScript(CARD_ID, script, params);
    if (!res.ok) {
      erroNovo.textContent = res.erro || tr("sh.erro_salvar", "Falha ao salvar compartilhamento.");
      erroNovo.classList.remove("oculto");
      return;
    }

    fecharModalNovo();
    exibirFeedback(res.saida?.trim() || tr("sh.salvo_ok", "Compartilhamento salvo com sucesso."));
    await carregarDados();
  });

  formUsuario.addEventListener("submit", async (e) => {
    e.preventDefault();
    erroUsuario.classList.add("oculto");

    const usuario = selectSmbUser.value.trim();
    const senha = inputSmbSenha.value;

    if (!usuario) {
      erroUsuario.textContent = tr("sh.erro_usr_invalido", "Selecione um usuário Linux válido.");
      erroUsuario.classList.remove("oculto");
      return;
    }
    if (senha.length < 4) {
      erroUsuario.textContent = tr("sh.erro_senha_curta", "Informe uma senha com pelo menos 4 caracteres.");
      erroUsuario.classList.remove("oculto");
      return;
    }

    const res = await Painel.rodarScript(CARD_ID, "usuario_samba.sh", {
      USUARIO: usuario,
      SENHA_SMB: senha
    });

    if (!res.ok) {
      erroUsuario.textContent = res.erro || tr("sh.erro_senha_smb", "Falha ao configurar senha Samba.");
      erroUsuario.classList.remove("oculto");
      return;
    }

    fecharModalUsuario();
    exibirFeedback(res.saida?.trim() || `${tr('sh.senha_smb_ok', 'Senha Samba definida para')} '${usuario}'.`);
    await carregarDados();
  });

  btnInstalarSmb.addEventListener("click", () => Painel.abrirTerminalComComando(estadoDeps.cmdSmb));
  btnInstalarSmbInline.addEventListener("click", () => Painel.abrirTerminalComComando(estadoDeps.cmdSmb));
  btnInstalarNfs.addEventListener("click", () => Painel.abrirTerminalComComando(estadoDeps.cmdNfs));
  btnInstalarNfsInline.addEventListener("click", () => Painel.abrirTerminalComComando(estadoDeps.cmdNfs));

  btnNovo.addEventListener("click", () => abrirModalNovo(null));
  btnUsuarioSmb.addEventListener("click", abrirModalUsuario);
  btnAtualizar.addEventListener("click", carregarDados);

  selectProto.addEventListener("change", atualizarCamposModalNovo);
  selectSmbAcesso.addEventListener("change", atualizarCamposModalNovo);

  btnsFecharNovo.forEach((b) => b.addEventListener("click", fecharModalNovo));
  btnsFecharUsuario.forEach((b) => b.addEventListener("click", fecharModalUsuario));

  await carregarDados();
}
