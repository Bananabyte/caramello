const formLogin = document.getElementById("form-login");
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

  const senha = campoSenha.value;
  if (!senha) {
    exibirErro("Por favor, digite a senha de administrador.");
    return;
  }

  btnEntrar.disabled = true;

  try {
    const resposta = await fetch("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ senha }),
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
