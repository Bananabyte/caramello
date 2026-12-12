package terminal

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"

	"meu-painel/config"
	"meu-painel/system"
)

const timeoutTerminal = 15 * time.Minute

type reqComando struct {
	Comando string `json:"comando"`
	Cwd     string `json:"cwd"`
}

type respComando struct {
	OK    bool   `json:"ok"`
	Saida string `json:"saida"`
	Erro  string `json:"erro,omitempty"`
	Cwd   string `json:"cwd"`
}

// RegistrarRotas adiciona o endpoint autenticado do Terminal Web ao roteador principal.
func RegistrarRotas(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/terminal/exec", handleExecutarComando)
}

func handleExecutarComando(w http.ResponseWriter, r *http.Request) {
	ip := config.ExtrairIP(r)

	var req reqComando
	if err := json.NewDecoder(io.LimitReader(r.Body, 16*1024)).Decode(&req); err != nil {
		responderJSON(w, http.StatusBadRequest, respComando{OK: false, Erro: "Requisição inválida"})
		return
	}

	comando := strings.TrimSpace(req.Comando)
	if comando == "" {
		responderJSON(w, http.StatusBadRequest, respComando{OK: false, Erro: "Comando vazio"})
		return
	}

	cwd := resolverDiretorioTrabalho(req.Cwd)

	// Tratamento dedicado para navegação de diretório ("cd <caminho>")
	if comando == "cd" || strings.HasPrefix(comando, "cd ") {
		alvo := strings.TrimSpace(strings.TrimPrefix(comando, "cd"))
		if alvo == "" || alvo == "~" {
			alvo = "/root"
		} else if !filepath.IsAbs(alvo) {
			alvo = filepath.Join(cwd, alvo)
		}
		alvoLimpo := filepath.Clean(alvo)

		info, err := os.Stat(alvoLimpo)
		if err != nil || !info.IsDir() {
			responderJSON(w, http.StatusOK, respComando{
				OK:   false,
				Erro: "Diretório não encontrado: " + alvoLimpo,
				Cwd:  cwd,
			})
			return
		}

		responderJSON(w, http.StatusOK, respComando{
			OK:    true,
			Saida: alvoLimpo,
			Cwd:   alvoLimpo,
		})
		return
	}

	system.RegistrarAuditoria(ip, "TERMINAL", "EXEC", comando)

	ctx, cancel := context.WithTimeout(context.Background(), timeoutTerminal)
	defer cancel()

	cmd := exec.CommandContext(ctx, "/bin/bash", "-c", comando)
	cmd.Dir = cwd
	cmd.Env = append(os.Environ(), "TERM=xterm-256color")

	var stdout, stderr bytes.Buffer
	cmd.Stdout = &stdout
	cmd.Stderr = &stderr

	err := cmd.Run()

	saidaCombinada := strings.TrimRight(stdout.String(), "\r\n")
	erroCombinado := strings.TrimRight(stderr.String(), "\r\n")

	if ctx.Err() == context.DeadlineExceeded {
		responderJSON(w, http.StatusOK, respComando{
			OK:    false,
			Saida: saidaCombinada,
			Erro:  "Tempo limite de execução excedido (15m).",
			Cwd:   cwd,
		})
		return
	}

	if err != nil {
		msgErro := erroCombinado
		if msgErro == "" {
			msgErro = err.Error()
		}
		if saidaCombinada != "" && erroCombinado != "" {
			msgErro = saidaCombinada + "\n" + erroCombinado
		}
		responderJSON(w, http.StatusOK, respComando{
			OK:    false,
			Saida: saidaCombinada,
			Erro:  msgErro,
			Cwd:   cwd,
		})
		return
	}

	if erroCombinado != "" && saidaCombinada != "" {
		saidaCombinada = saidaCombinada + "\n" + erroCombinado
	} else if erroCombinado != "" {
		saidaCombinada = erroCombinado
	}

	responderJSON(w, http.StatusOK, respComando{
		OK:    true,
		Saida: saidaCombinada,
		Cwd:   cwd,
	})
}

func resolverDiretorioTrabalho(cwd string) string {
	limpo := filepath.Clean(strings.TrimSpace(cwd))
	if limpo == "" || limpo == "." || !filepath.IsAbs(limpo) {
		limpo = "/root"
	}
	if info, err := os.Stat(limpo); err == nil && info.IsDir() {
		return limpo
	}
	if wd, err := os.Getwd(); err == nil {
		return wd
	}
	return "/"
}

func responderJSON(w http.ResponseWriter, status int, payload respComando) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}
