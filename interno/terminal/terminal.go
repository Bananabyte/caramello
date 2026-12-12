package terminal

import (
	"bufio"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"os/user"
	"path/filepath"
	"strings"
	"sync"
)

type requisicaoComando struct {
	Comando string `json:"comando"`
	Cwd     string `json:"cwd"`
}

func HandlerExecutar(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Método não permitido", http.StatusMethodNotAllowed)
		return
	}

	var req requisicaoComando
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "JSON inválido", http.StatusBadRequest)
		return
	}

	cmdStr := strings.TrimSpace(req.Comando)
	if cmdStr == "" {
		return
	}

	cwd := req.Cwd
	if cwd == "" {
		if home, err := os.UserHomeDir(); err == nil {
			cwd = home
		} else {
			cwd = "/root"
		}
	}

	usuario := "root"
	if u, err := user.Current(); err == nil && u.Username != "" {
		usuario = u.Username
	}
	host := "servidor"
	if h, err := os.Hostname(); err == nil && h != "" {
		host = h
	}
	simbolo := "$"
	if usuario == "root" {
		simbolo = "#"
	}

	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("X-Content-Type-Options", "nosniff")

	flusher, _ := w.(http.Flusher)

	// Tratamento especial para comando 'cd'
	if cmdStr == "cd" || strings.HasPrefix(cmdStr, "cd ") {
		destino := strings.TrimSpace(strings.TrimPrefix(cmdStr, "cd"))
		if destino == "" || destino == "~" {
			if h, err := os.UserHomeDir(); err == nil {
				destino = h
			}
		} else if !filepath.IsAbs(destino) {
			destino = filepath.Join(cwd, destino)
		}
		destino = filepath.Clean(destino)
		if info, err := os.Stat(destino); err == nil && info.IsDir() {
			cwd = destino
		} else {
			fmt.Fprintf(w, "bash: cd: %s: Diretório inexistente\n", destino)
		}
		fmt.Fprintf(w, "\n__PROMPT__:%s@%s:%s%s\n__CWD__:%s\n", usuario, host, cwd, simbolo, cwd)
		if flusher != nil {
			flusher.Flush()
		}
		return
	}

	// CommandContext encerra o subprocesso caso o usuário clique em Fechar (abort)
	cmd := exec.CommandContext(r.Context(), "bash", "-c", cmdStr)
	cmd.Dir = cwd
	cmd.Env = append(os.Environ(),
		"DEBIAN_FRONTEND=noninteractive",
		"LANG=C.UTF-8",
		"LC_ALL=C.UTF-8",
		"TERM=xterm",
	)

	stdout, err := cmd.StdoutPipe()
	if err != nil {
		fmt.Fprintf(w, "Erro ao iniciar pipe: %v\n__CWD__:%s\n", err, cwd)
		return
	}
	stderr, err := cmd.StderrPipe()
	if err != nil {
		fmt.Fprintf(w, "Erro ao iniciar stderr: %v\n__CWD__:%s\n", err, cwd)
		return
	}

	if err := cmd.Start(); err != nil {
		fmt.Fprintf(w, "Erro ao executar: %v\n__CWD__:%s\n", err, cwd)
		return
	}

	var mu sync.Mutex
	enviarLinha := func(r io.Reader) {
		scanner := bufio.NewScanner(r)
		buf := make([]byte, 0, 64*1024)
		scanner.Buffer(buf, 1024*1024)
		for scanner.Scan() {
			mu.Lock()
			fmt.Fprintln(w, scanner.Text())
			if flusher != nil {
				flusher.Flush()
			}
			mu.Unlock()
		}
	}

	var wg sync.WaitGroup
	wg.Add(2)
	go func() {
		defer wg.Done()
		enviarLinha(stdout)
	}()
	go func() {
		defer wg.Done()
		enviarLinha(stderr)
	}()

	wg.Wait()
	_ = cmd.Wait()

	// SINAL DE FIM DE EXECUÇÃO
	fmt.Fprintf(w, "\n__FIM_EXECUCAO__\n")
	
	// Restaura o prompt
	fmt.Fprintf(w, "__PROMPT__:%s@%s:%s%s\n__CWD__:%s\n", usuario, host, cwd, simbolo, cwd)
	if flusher != nil {
		flusher.Flush()
	}
}