let cwdAtual = '';
let executando = false;
export function inicializarTerminal(aoFechar) {
    document.getElementById('btn-fechar-terminal').onclick = () => { document.getElementById('modal-terminal-overlay').style.display = 'none'; };
    document.getElementById('modal-terminal-form').onsubmit = async (e) => {
        e.preventDefault();
        const input = document.getElementById('modal-terminal-input');
        const cmd = input.value.trim();
        if (!cmd) return;
        const saida = document.getElementById('modal-terminal-saida');
        saida.textContent += `root@servidor:~# ${cmd}\n`;
        input.value = '';
        try {
            const resp = await fetch('/api/terminal/exec', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ comando: cmd, cwd: cwdAtual }) });
            const reader = resp.body.getReader();
            const decoder = new TextDecoder();
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                saida.textContent += decoder.decode(value);
                saida.scrollTop = saida.scrollHeight;
            }
        } catch (e) { saida.textContent += "Erro de comunicação.\n"; }
    };
}
export function abrirTerminal() { document.getElementById('modal-terminal-overlay').style.display = 'flex'; }
export function fecharTerminal() { document.getElementById('modal-terminal-overlay').style.display = 'none'; }
