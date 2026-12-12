package shares

import (
	"bufio"
	"encoding/json"
	"net/http"
	"os"
	"os/exec"
	"strings"
)

type ExportNFS struct {
	Path     string `json:"path"`
	Host     string `json:"host"`
	Opcoes   string `json:"opcoes"`
}

type NFSRequest struct {
	Acao   string `json:"acao"` // "adicionar", "remover", "status"
	Path   string `json:"path"`
	Host   string `json:"host"`
	Opcoes string `json:"opcoes"`
	Ativo  bool   `json:"ativo"` // Usado para start/stop
}

func HandlerGerenciarNFS(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Método não permitido", http.StatusMethodNotAllowed)
		return
	}

	var req NFSRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "JSON inválido", http.StatusBadRequest)
		return
	}

	var err error
	switch req.Acao {
	case "adicionar":
		err = adicionarExportNFS(req.Path, req.Host, req.Opcoes)
	case "remover":
		err = removerExportNFS(req.Path)
	case "servico":
		err = controlarServicoNFS(req.Ativo)
	default:
		http.Error(w, "Ação inválida", http.StatusBadRequest)
		return
	}

	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	invalidarCache()
	w.Write([]byte(`{"status":"ok"}`))
}

func adicionarExportNFS(path, host, opcoes string) error {
	if host == "" { host = "*" }
	if opcoes == "" { opcoes = "rw,sync,no_subtree_check" }

	// Cria a pasta se não existir
	if _, err := os.Stat(path); os.IsNotExist(err) {
		os.MkdirAll(path, 0777)
		os.Chmod(path, 0777)
	}

	f, err := os.OpenFile("/etc/exports", os.O_APPEND|os.O_WRONLY|os.O_CREATE, 0644)
	if err != nil { return err }
	defer f.Close()

	linha := path + " " + host + "(" + opcoes + ")\n"
	if _, err := f.WriteString(linha); err != nil { return err }

	exec.Command("exportfs", "-ra").Run()
	return nil
}

func removerExportNFS(path string) error {
	conteudo, err := os.ReadFile("/etc/exports")
	if err != nil { return err }

	linhas := strings.Split(string(conteudo), "\n")
	var novas []string
	for _, l := range linhas {
		if strings.HasPrefix(strings.TrimSpace(l), path) {
			continue // Pula a linha deste path
		}
		novas = append(novas, l)
	}

	if err := os.WriteFile("/etc/exports", []byte(strings.Join(novas, "\n")), 0644); err != nil {
		return err
	}
	exec.Command("exportfs", "-ra").Run()
	return nil
}

func controlarServicoNFS(ativar bool) error {
	acao := "start"
	if !ativar { acao = "stop" }
	
	// Tenta systemctl primeiro
	if err := exec.Command("systemctl", acao, "nfs-server").Run(); err != nil {
		// Fallback para Debian/Ubuntu
		if err := exec.Command("systemctl", acao, "nfs-kernel-server").Run(); err != nil {
			return err
		}
	}
	return nil
}

// Lê os exports formatados corretamente
func lerExportsNFSDetalhado() []ExportNFS {
	exports := []ExportNFS{}
	arq, err := os.Open("/etc/exports")
	if err != nil { return exports }
	defer arq.Close()

	scanner := bufio.NewScanner(arq)
	for scanner.Scan() {
		linha := strings.TrimSpace(scanner.Text())
		if linha == "" || strings.HasPrefix(linha, "#") { continue }
		
		// Exemplo de linha: /home/share 192.168.1.0/24(rw,sync)
		campos := strings.Fields(linha)
		if len(campos) >= 2 {
			path := campos[0]
			hostOpcoes := campos[1]
			
			host := hostOpcoes
			opcoes := "rw,sync,no_subtree_check" // Padrão
			
			if idx := strings.Index(hostOpcoes, "("); idx != -1 {
				host = hostOpcoes[:idx]
				opcoes = strings.Trim(hostOpcoes[idx:], "()")
			}
			
			exports = append(exports, ExportNFS{Path: path, Host: host, Opcoes: opcoes})
		} else if len(campos) == 1 {
			exports = append(exports, ExportNFS{Path: campos[0], Host: "*", Opcoes: "rw"})
		}
	}
	return exports
}