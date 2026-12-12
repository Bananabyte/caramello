package logs

import (
	"bufio"
	"context"
	"fmt"
	"net/http"
	"os/exec"
	"strings"
	"time"
)

// HandlerSSE gerencia a conexão SSE para envio de logs em tempo real.
func HandlerSSE(w http.ResponseWriter, r *http.Request) {
	// Configuração dos headers SSE
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")
	w.Header().Set("Access-Control-Allow-Origin", "*")

	flusher, ok := w.(http.Flusher)
	if !ok {
		http.Error(w, "Streaming não suportado", http.StatusInternalServerError)
		return
	}

	// Contexto para cancelar o comando se o cliente desconectar
	ctx, cancel := context.WithCancel(r.Context())
	defer cancel()

	// Tenta usar journalctl primeiro
	cmd := exec.CommandContext(ctx, "journalctl", "-f", "-n", "50", "--no-pager", "--output=short-iso")
	
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		http.Error(w, "Erro ao iniciar journalctl", http.StatusInternalServerError)
		return
	}

	if err := cmd.Start(); err != nil {
		// Fallback: tenta tail -f /var/log/syslog
		cmd = exec.CommandContext(ctx, "tail", "-f", "-n", "50", "/var/log/syslog")
		stdout, err = cmd.StdoutPipe()
		if err != nil {
			http.Error(w, "Erro ao iniciar tail", http.StatusInternalServerError)
			return
		}
		if err := cmd.Start(); err != nil {
			http.Error(w, "Nenhum log do sistema encontrado", http.StatusNotFound)
			return
		}
	}

	// Envia um evento de "conectado" para o cliente saber que está tudo ok
	fmt.Fprintf(w, "event: conectado\ndata: Conexão estabelecida com sucesso\n\n")
	flusher.Flush()

	// Lê a saída linha por linha e envia via SSE
	scanner := bufio.NewScanner(stdout)
	for scanner.Scan() {
		linha := scanner.Text()
		// Sanitiza a linha para não quebrar o protocolo SSE (remove \n internos)
		linha = strings.TrimSpace(linha)
		if linha == "" {
			continue
		}

		// Formato SSE: "data: <linha>\n\n"
		fmt.Fprintf(w, "data: %s\n\n", linha)
		flusher.Flush()

		// Verifica se o cliente desconectou
		select {
		case <-r.Context().Done():
			return
		case <-time.After(10 * time.Millisecond):
			// Pequena pausa para não sobrecarregar a CPU
		}
	}

	if err := scanner.Err(); err != nil {
		fmt.Fprintf(w, "event: erro\ndata: Erro ao ler logs: %v\n\n", err)
		flusher.Flush()
	}

	cmd.Wait()
}
