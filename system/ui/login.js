import { iniciarI18n } from "/ui/i18n/i18n.js";
iniciarI18n();

const formLogin = document.getElementById("form-login");
const campoUsuario = document.getElementById("campo-usuario");
const campoSenha = document.getElementById("campo-senha");
const msgErro = document.getElementById("login-mensagem-erro");
const btnEntrar = document.getElementById("btn-entrar");

function exibirErro(texto) {
  msgErro.textContent = texto;
  msgErro.classList.remove("oculto");
}

function limparErro() {
  msgErro.textContent = "";
  msgErro.classList.add("oculto");
}

formLogin.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  limparErro();

  const usuario = (campoUsuario?.value || "admin").trim();
  const senha = campoSenha.value;

  if (!usuario || !senha) {
    exibirErro("Por favor, preencha o usuário e a senha.");
    return;
  }

  btnEntrar.disabled = true;

  try {
    const resposta = await fetch("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ usuario, senha }),
    });

    const dados = await resposta.json();

    if (!resposta.ok || !dados.ok) {
      exibirErro(dados.erro || "Falha ao autenticar.");
      campoSenha.value = "";
      campoSenha.focus();
      return;
    }

    if (dados.csrf_token) {
      sessionStorage.setItem("csrf_token", dados.csrf_token);
    }

    window.location.href = "/";
  } catch (err) {
    exibirErro("Erro de comunicação com o servidor.");
  } finally {
    btnEntrar.disabled = false;
  }
});
