export async function iniciarCard(elementoCard, Painel) {
  const CARD_ID = "shares";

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

  // Modal Novo Share
  const modalNovo = elementoCard.querySelector(".sh-modal-novo");
  const formNovo = elementoCard.querySelector(".sh-form-novo");
  const selectProto = elementoCard.querySelector(".sh-select-protocolo");
  const inputCaminho = elementoCard.querySelector(".sh-input-caminho");
  const camposSamba = elementoCard.querySelector(".sh-campos-samba");
  const inputSmbNome = elementoCard.querySelector(".sh-input-smb-nome");
  const selectSmbAcesso = elementoCard.querySelector(".sh-select-smb-acesso");
  const grupoSmbUsuarios = elementoCard.querySelector(".sh-grupo-smb-usuarios");
  const inputSmbUsuarios = elementoCard.querySelector(".sh-input-smb-usuarios");
  const camposNfs = elementoCard.querySelector(".sh-campos-nfs");
  const inputNfsRede = elementoCard.querySelector(".sh-input-nfs-rede");
  const selectNfsPerm = elementoCard.querySelector(".sh-select-nfs-perm");
  const erroNovo = elementoCard.querySelector(".sh-modal-novo-erro");
  const btnsFecharNovo = elementoCard.querySelectorAll(".sh-fechar-modal-novo");

  // Modal Usuário SMB
  const modalUsuario = elementoCard.querySelector(".sh-modal-usuario");
  const formUsuario = elementoCard.querySelector(".sh-form-usuario");
  const inputSmbUser = elementoCard.querySelector(".sh-input-smb-user");
  const inputSmbSenha = elementoCard.querySelector(".sh-input-smb-senha");
  const erroUsuario = elementoCard.querySelector(".sh-modal-usuario-erro");
  const btnsFecharUsuario = elementoCard.querySelectorAll(".sh-fechar-modal-usuario");

  let estadoDeps = {
    smbInstalado: false,
    nfsInstalado: false,
    cmdSmb: "apt update && apt install -y samba",
    cmdNfs: "apt update && apt install -y nfs-kernel-server"
  };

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
      badge.textContent = "Não instalado";
      badge.classList.add("badge-muted");
    } else if (ativo) {
      badge.textContent = "Ativo";
      badge.classList.add("badge-success");
    } else {
      badge.textContent = "Parado";
      badge.classList.add("badge-warning");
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
      btnNovo.classList.add("oculto");
      btnUsuarioSmb.classList.add("oculto");
      return false;
    }

    bannerTotal.classList.add("oculto");
    conteudo.classList.remove("oculto");
    btnNovo.classList.remove("oculto");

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
    } else {
      grupoSmbUsuarios.classList.remove("oculto");
    }
  }

  function abrirModalNovo() {
    formNovo.reset();
    erroNovo.classList.add("oculto");

    const optSmb = selectProto.querySelector('option[value="samba"]');
    const optNfs = selectProto.querySelector('option[value="nfs"]');
    if (optSmb) optSmb.disabled = !estadoDeps.smbInstalado;
    if (optNfs) optNfs.disabled = !estadoDeps.nfsInstalado;

    selectProto.value = estadoDeps.smbInstalado ? "samba" : "nfs";
    atualizarCamposModalNovo();
    modalNovo.classList.remove("oculto");
  }

  function fecharModalNovo() {
    modalNovo.classList.add("oculto");
  }

  function abrirModalUsuario() {
    formUsuario.reset();
    erroUsuario.classList.add("oculto");
    modalUsuario.classList.remove("oculto");
  }

  function fecharModalUsuario() {
    modalUsuario.classList.add("oculto");
  }

  async function removerShare(share, botao) {
    const desc = share.protocolo === "samba" ? `Samba [${share.nome}]` : `NFS ${share.caminho} (${share.nome})`;
    if (!confirm(`Deseja realmente remover o compartilhamento ${desc}?`)) return;

    botao.disabled = true;
    try {
      const script = share.protocolo === "samba" ? "remover_samba.sh" : "remover_nfs.sh";
      const params = share.protocolo === "samba"
        ? { NOME: share.nome }
        : { CAMINHO: share.caminho, REDE: share.nome };

      const res = await Painel.rodarScript(CARD_ID, script, params);
      if (!res.ok) {
        exibirFeedback(res.erro || "Falha ao remover compartilhamento.", true);
        return;
      }
      exibirFeedback(res.saida?.trim() || "Compartilhamento removido com sucesso.");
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
      exibirFeedback(res.erro || "Erro ao listar compartilhamentos.", true);
      return;
    }

    let dados = { samba_ativo: false, nfs_ativo: false, shares: [] };
    try {
      dados = JSON.parse(res.saida || "{}");
    } catch (_) {
      exibirFeedback("Resposta inválida ao ler compartilhamentos.", true);
      return;
    }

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

      const tdNome = clone.querySelector(".item-nome");
      tdNome.textContent = item.nome;
      tdNome.title = item.nome;

      const tdCaminho = clone.querySelector(".item-caminho");
      tdCaminho.textContent = item.caminho;
      tdCaminho.title = item.caminho;

      const tdPerm = clone.querySelector(".item-perm");
      tdPerm.textContent = item.permissao;
      tdPerm.title = item.permissao;

      const btnRemover = clone.querySelector(".item-btn-remover");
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
      erroNovo.textContent = "Informe um caminho absoluto válido (ex: /srv/arquivos).";
      erroNovo.classList.remove("oculto");
      return;
    }

    let script = "";
    let params = {};

    if (proto === "samba") {
      const nome = inputSmbNome.value.trim();
      if (!nome) {
        erroNovo.textContent = "Informe o nome do compartilhamento Samba.";
        erroNovo.classList.remove("oculto");
        return;
      }
      script = "salvar_samba.sh";
      params = {
        NOME: nome,
        CAMINHO: caminho,
        ACESSO: selectSmbAcesso.value,
        USUARIOS: inputSmbUsuarios.value.trim()
      };
    } else {
      const rede = inputNfsRede.value.trim() || "*";
      script = "salvar_nfs.sh";
      params = {
        CAMINHO: caminho,
        REDE: rede,
        PERMISSAO: selectNfsPerm.value
      };
    }

    const res = await Painel.rodarScript(CARD_ID, script, params);
    if (!res.ok) {
      erroNovo.textContent = res.erro || "Falha ao criar compartilhamento.";
      erroNovo.classList.remove("oculto");
      return;
    }

    fecharModalNovo();
    exibirFeedback(res.saida?.trim() || "Compartilhamento criado com sucesso.");
    await carregarDados();
  });

  formUsuario.addEventListener("submit", async (e) => {
    e.preventDefault();
    erroUsuario.classList.add("oculto");

    const usuario = inputSmbUser.value.trim();
    const senha = inputSmbSenha.value;

    if (!usuario || senha.length < 4) {
      erroUsuario.textContent = "Informe o usuário Linux e uma senha com pelo menos 4 caracteres.";
      erroUsuario.classList.remove("oculto");
      return;
    }

    const res = await Painel.rodarScript(CARD_ID, "usuario_samba.sh", {
      USUARIO: usuario,
      SENHA_SMB: senha
    });

    if (!res.ok) {
      erroUsuario.textContent = res.erro || "Falha ao configurar senha Samba.";
      erroUsuario.classList.remove("oculto");
      return;
    }

    fecharModalUsuario();
    exibirFeedback(res.saida?.trim() || `Senha Samba definida para '${usuario}'.`);
  });

  btnInstalarSmb.addEventListener("click", () => Painel.abrirTerminalComComando(estadoDeps.cmdSmb));
  btnInstalarSmbInline.addEventListener("click", () => Painel.abrirTerminalComComando(estadoDeps.cmdSmb));
  btnInstalarNfs.addEventListener("click", () => Painel.abrirTerminalComComando(estadoDeps.cmdNfs));
  btnInstalarNfsInline.addEventListener("click", () => Painel.abrirTerminalComComando(estadoDeps.cmdNfs));

  btnNovo.addEventListener("click", abrirModalNovo);
  btnUsuarioSmb.addEventListener("click", abrirModalUsuario);
  btnAtualizar.addEventListener("click", carregarDados);

  selectProto.addEventListener("change", atualizarCamposModalNovo);
  selectSmbAcesso.addEventListener("change", atualizarCamposModalNovo);

  btnsFecharNovo.forEach((b) => b.addEventListener("click", fecharModalNovo));
  btnsFecharUsuario.forEach((b) => b.addEventListener("click", fecharModalUsuario));

  await carregarDados();
}
