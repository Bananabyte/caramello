import { renderizar as renderCPU } from './cards/cpu.js';
import { renderizar as renderMemoria } from './cards/memoria.js';
import { renderizar as renderSistema } from './cards/sistema.js';
import { renderizar as renderDiscos } from './cards/discos.js';
import { renderizar as renderShares } from './cards/shares.js';
import { renderizar as renderRede } from './cards/rede.js';
import { renderizar as renderMaquinas } from './cards/maquinas.js';
import { renderizar as renderBancos } from './cards/bancos.js';
import { renderizar as renderWebservers } from './cards/webservers.js';
import { renderizar as renderFirewall } from './cards/firewall.js';
import { renderizar as renderUsuarios } from './cards/usuarios.js';
import { inicializarTerminal, abrirTerminal } from './terminal.js';
import { inicializar as inicializarLogs } from './cards/logs.js';

async function carregarComponente(caminhoHtml, idDestino) {
    try {
        const resposta = await fetch(caminhoHtml);
        const html = await resposta.text();
        document.getElementById(idDestino).innerHTML = html;
    } catch (erro) { console.error("Erro ao carregar", caminhoHtml, erro); }
}

async function atualizarMetricas() {
    try {
        const resposta = await fetch('/api/metricas');
        const dados = await resposta.json();
        if (dados.cpu) renderCPU(dados.cpu);
        if (dados.memoria) renderMemoria(dados.memoria);
        if (dados.sistema) renderSistema(dados.sistema);
        if (dados.discos) renderDiscos(dados.discos);
        if (dados.shares) renderShares(dados.shares);
        if (dados.rede) renderRede(dados.rede);
        if (dados.maquinas) renderMaquinas(dados.maquinas);
        if (dados.bancos) renderBancos(dados.bancos);
        if (dados.webservers) renderWebservers(dados.webservers);
        if (dados.firewall) renderFirewall(dados.firewall);
    } catch (erro) { console.error("Erro ao buscar métricas:", erro); }
}

document.addEventListener("DOMContentLoaded", async () => {
    await carregarComponente("html/sidebar.html", "sidebar");
    try {
        const respModal = await fetch("html/terminal-modal.html");
        document.body.insertAdjacentHTML('beforeend', await respModal.text());
        inicializarTerminal(() => atualizarMetricas());
    } catch (e) {}
    
    const btnNavTerminal = document.getElementById("nav-abrir-terminal");
    if (btnNavTerminal) {
        btnNavTerminal.addEventListener("click", (e) => { e.preventDefault(); abrirTerminal(); });
    }
    
    const area = document.getElementById("area-metricas");
    const cards = [
        "html/cards/logs.html", "html/cards/cpu.html", "html/cards/memoria.html",
        "html/cards/sistema.html", "html/cards/discos.html", "html/cards/shares.html",
        "html/cards/rede.html", "html/cards/maquinas.html", "html/cards/bancos.html",
        "html/cards/webservers.html", "html/cards/firewall.html", "html/cards/usuarios.html"
    ];
    for (const card of cards) {
        try {
            const resp = await fetch(card);
            area.insertAdjacentHTML('beforeend', await resp.text());
        } catch(e) {}
    }

    atualizarMetricas();
    setInterval(atualizarMetricas, 1500);
    renderUsuarios(); 
    inicializarLogs();

    const btnConfig = document.getElementById('nav-configuracoes');
    const modalConfig = document.getElementById('modal-config-overlay');
    const btnFecharConfig = document.getElementById('btn-fechar-config');
    const btnSalvarSenha = document.getElementById('btn-salvar-senha');

    if (btnConfig) btnConfig.addEventListener('click', (e) => { e.preventDefault(); modalConfig.style.display = 'flex'; });
    if (btnFecharConfig) btnFecharConfig.addEventListener('click', () => { modalConfig.style.display = 'none'; });
    if (btnSalvarSenha) {
        btnSalvarSenha.addEventListener('click', async () => {
            const senhaAtual = document.getElementById('config-senha-atual').value;
            const novaSenha = document.getElementById('config-nova-senha').value;
            const confirmaSenha = document.getElementById('config-confirma-senha').value;
            if (novaSenha !== confirmaSenha) { alert("As senhas não coincidem."); return; }
            if (!senhaAtual || !novaSenha) { alert("Preencha todos os campos."); return; }

            btnSalvarSenha.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Salvando...';
            btnSalvarSenha.disabled = true;

            try {
                const resp = await fetch('/api/config/senha', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ senha_atual: senhaAtual, nova_senha: novaSenha })
                });
                if (resp.ok) {
                    alert("Senha alterada com sucesso!");
                    modalConfig.style.display = 'none';
                    document.getElementById('config-senha-atual').value = '';
                    document.getElementById('config-nova-senha').value = '';
                    document.getElementById('config-confirma-senha').value = '';
                } else { alert("Erro: " + await resp.text()); }
            } catch (err) { alert("Erro de comunicação."); }
            finally {
                btnSalvarSenha.innerHTML = '<i class="fas fa-save"></i> Salvar';
                btnSalvarSenha.disabled = false;
            }
        });
    }
});
