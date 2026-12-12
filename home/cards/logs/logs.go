package logs

import (
	"bufio"
	"encoding/json"
	"fmt"
	"net/http"
	"os/exec"
	"regexp"
	"strings"
	"time"
)

var regexPrioridade = regexp.MustCompile(`^[0-7]$`)

type LinhaLog struct {
	Timestamp string `json:"timestamp"`
	Unidade   string `json:"unidade"`
	Mensagem  string `json:"mensagem"`
	Nivel     string `json:"nivel"`
}

// RegistrarRotas adiciona o endpoint SSE do card Logs ao roteador HTTP.
func RegistrarRotas(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/cards/logs/stream", handleStreamLogs)
}

func handleStreamLogs(w http.ResponseWriter, r *http.Request) {
	flusher, ok := w.(http.Flusher)
	if !ok {
		http.Error(w, "Streaming SSE não suportado", http.StatusInternalServerError)
		return
	}

	prioridade := strings.TrimSpace(r.URL.Query().Get("prioridade"))
	if !regexPrioridade.MatchString(prioridade) {
		prioridade = "6" // info por padrão
	}

	w.Header().Set("Content-Type", "text/event-stream; charset=utf-8")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")
	w.Header().Set("X-Accel-Buffering", "no")

	ctx := r.Context()
	cmd := exec.CommandContext(ctx, "journalctl", "-f", "-n", "40", "-p", prioridade, "-o", "json")
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		enviarEventoErro(w, flusher, "Falha ao abrir pipe do journalctl: "+err.Error())
		return
	}

	if err := cmd.Start(); err != nil {
		enviarEventoErro(w, flusher, "Falha ao iniciar journalctl: "+err.Error())
		return
	}

	defer func() {
		if cmd.Process != nil {
			_ = cmd.Process.Kill()
		}
		_ = cmd.Wait()
	}()

	scanner := bufio.NewScanner(stdout)
	buf := make([]byte, 0, 64*1024)
	scanner.Buffer(buf, 512*1024)

	for scanner.Scan() {
		select {
		case <-ctx.Done():
			return
		default:
		}

		linhaBruta := scanner.Bytes()
		var registro map[string]any
		if err := json.Unmarshal(linhaBruta, &registro); err != nil {
			continue
		}

		item := parsearEntradaJournal(registro)
		payload, err := json.Marshal(item)
		if err != nil {
			continue
		}

		_, _ = fmt.Fprintf(w, "data: %s\n\n", payload)
		flusher.Flush()
	}
}

func parsearEntradaJournal(reg map[string]any) LinhaLog {
	msg := extrairTexto(reg["MESSAGE"])
	unidade := extrairTexto(reg["SYSLOG_IDENTIFIER"])
	if unidade == "" {
		unidade = extrairTexto(reg["_SYSTEMD_UNIT"])
	}
	if unidade == "" {
		unidade = "sistema"
	}

	prioStr := extrairTexto(reg["PRIORITY"])
	nivel := "info"
	switch prioStr {
	case "0", "1", "2", "3":
		nivel = "erro"
	case "4":
		nivel = "alerta"
	default:
		nivel = "info"
	}

	ts := ""
	if rawTS := extrairTexto(reg["__REALTIME_TIMESTAMP"]); len(rawTS) > 6 {
		// Microssegundos desde epoch -> formata HH:MM:SS local
		var micros int64
		_, _ = fmt.Sscanf(rawTS, "%d", &micros)
		if micros > 0 {
			sec := micros / 1_000_000
			nsec := (micros % 1_000_000) * 1000
			ts = formatarHoraLocal(sec, nsec)
		}
	}

	return LinhaLog{
		Timestamp: ts,
		Unidade:   unidade,
		Mensagem:  msg,
		Nivel:     nivel,
	}
}

func formatarHoraLocal(sec, nsec int64) string {
	return time.Unix(sec, nsec).Local().Format("15:04:05")
}

func extrairTexto(v any) string {
	switch val := v.(type) {
	case string:
		return val
	case []any:
		// Quando journalctl serializa bytes não-UTF8 como array de inteiros
		b := make([]byte, 0, len(val))
		for _, item := range val {
			if num, ok := item.(float64); ok {
				b = append(b, byte(num))
			}
		}
		return string(b)
	default:
		return ""
	}
}

func enviarEventoErro(w http.ResponseWriter, flusher http.Flusher, msg string) {
	payload, _ := json.Marshal(LinhaLog{
		Timestamp: "--:--:--",
		Unidade:   "journalctl",
		Mensagem:  msg,
		Nivel:     "erro",
	})
	_, _ = fmt.Fprintf(w, "data: %s\n\n", payload)
	flusher.Flush()
}
