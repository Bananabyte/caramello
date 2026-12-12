package usuarios

import (
	"bufio"
	"encoding/json"
	"net/http"
	"os"
	"os/exec"
	"strings"
)

type GrupoLinux struct {
	Nome    string   `json:"nome"`
	GID     string   `json:"gid"`
	Membros []string `json:"membros"`
}

type GrupoRequest struct {
	Acao   string `json:"acao"`
	Nome   string `json:"nome"`
	Membro string `json:"membro,omitempty"`
	Tipo   string `json:"tipo,omitempty"`
}

func HandlerGrupos(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	if r.Method == http.MethodGet {
		json.NewEncoder(w).Encode(listarGrupos())
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Método não permitido", http.StatusMethodNotAllowed)
		return
	}

	var req GrupoRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "JSON inválido", http.StatusBadRequest)
		return
	}

	var err error
	switch req.Acao {
	case "adicionar":
		args := []string{}
		if req.Tipo == "sistema" { args = append(args, "-r") }
		args = append(args, req.Nome)
		err = exec.Command("groupadd", args...).Run()
	case "remover":
		err = exec.Command("groupdel", req.Nome).Run()
	case "add_membro":
		err = exec.Command("usermod", "-aG", req.Nome, req.Membro).Run()
	case "rem_membro":
		err = exec.Command("gpasswd", "-d", req.Membro, req.Nome).Run()
	default:
		http.Error(w, "Ação inválida", http.StatusBadRequest)
		return
	}

	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	w.Write([]byte(`{"status":"ok"}`))
}

func listarGrupos() []GrupoLinux {
	grupos := []GrupoLinux{}
	
	arq, err := os.Open("/etc/group")
	if err != nil { return grupos }
	defer arq.Close()

	scanner := bufio.NewScanner(arq)
	for scanner.Scan() {
		linha := strings.TrimSpace(scanner.Text())
		if linha == "" || strings.HasPrefix(linha, "#") { continue }
		
		campos := strings.Split(linha, ":")
		if len(campos) >= 4 {
			nome := campos[0]
			gid := campos[2]
			membrosStr := campos[3]
			
			// Filtro: Grupos comuns (GID >= 1000), sambashare e sudo.
			// O root não é listado para não permitir que usuários comuns sejam adicionados a ele.
			isComum := len(gid) >= 4 && gid[0] >= '1'
			if isComum || nome == "sambashare" || nome == "sudo" {
				var membros []string
				if membrosStr != "" {
					membros = strings.Split(membrosStr, ",")
				} else {
					membros = []string{}
				}
				grupos = append(grupos, GrupoLinux{Nome: nome, GID: gid, Membros: membros})
			}
		}
	}
	return grupos
}