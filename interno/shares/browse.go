package shares

import (
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
)

type DiretorioInfo struct {
	Nome    string `json:"nome"`
	Caminho string `json:"caminho"`
}

func HandlerBrowse(w http.ResponseWriter, r *http.Request) {
	caminho := r.URL.Query().Get("caminho")
	if caminho == "" {
		caminho = "/"
	}

	// Limpa o caminho para evitar travessia (../)
	caminho = filepath.Clean(caminho)

	entradas, err := os.ReadDir(caminho)
	if err != nil {
		http.Error(w, "Erro ao ler diretório: "+err.Error(), http.StatusInternalServerError)
		return
	}

	var pastas []DiretorioInfo
	for _, entrada := range entradas {
		if entrada.IsDir() {
			// Ignora pastas de sistema ou ocultas para não poluir
			nome := entrada.Name()
			if strings.HasPrefix(nome, ".") || nome == "proc" || nome == "sys" || nome == "dev" {
				continue
			}
			pastas = append(pastas, DiretorioInfo{
				Nome:    nome,
				Caminho: filepath.Join(caminho, nome),
			})
		}
	}

	// Ordena alfabeticamente
	sort.Slice(pastas, func(i, j int) bool {
		return strings.ToLower(pastas[i].Nome) < strings.ToLower(pastas[j].Nome)
	})

	resposta := map[string]interface{}{
		"atual":  caminho,
		"pastas": pastas,
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(resposta)
}