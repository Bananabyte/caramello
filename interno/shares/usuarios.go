package shares

import (
	"encoding/json"
	"net/http"
	"os/exec"
	"strings"
)

type UsuarioSamba struct {
	Nome string `json:"nome"`
}

func HandlerUsuarios(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodGet {
		listarUsuariosSamba(w)
	} else if r.Method == http.MethodPost {
		gerenciarUsuarioSamba(w, r)
	} else {
		http.Error(w, "Método não permitido", http.StatusMethodNotAllowed)
	}
}

func listarUsuariosSamba(w http.ResponseWriter) {
	out, err := exec.Command("pdbedit", "-L").Output()
	if err != nil {
		http.Error(w, "Erro ao listar usuários: "+err.Error(), http.StatusInternalServerError)
		return
	}

	var usuarios []UsuarioSamba
	linhas := strings.Split(string(out), "\n")
	for _, linha := range linhas {
		linha = strings.TrimSpace(linha)
		if linha == "" {
			continue
		}
		// O pdbedit -L retorna: usuario:uid:descrição
		partes := strings.Split(linha, ":")
		if len(partes) > 0 {
			usuarios = append(usuarios, UsuarioSamba{Nome: partes[0]})
		}
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(usuarios)
}

func gerenciarUsuarioSamba(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Acao  string `json:"acao"` // "adicionar" ou "remover"
		Nome  string `json:"nome"`
		Senha string `json:"senha,omitempty"` // Opcional na remoção
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "JSON inválido", http.StatusBadRequest)
		return
	}

	if req.Acao == "adicionar" {
		// Verifica se o usuário existe no Linux primeiro
		if _, err := exec.Command("id", "-u", req.Nome).Output(); err != nil {
			http.Error(w, "Usuário não existe no sistema Linux. Crie-o primeiro.", http.StatusBadRequest)
			return
		}

		// Adiciona ao Samba
		cmd := exec.Command("smbpasswd", "-a", "-s", req.Nome)
		cmd.Stdin = strings.NewReader(req.Senha + "\n" + req.Senha + "\n")
		if err := cmd.Run(); err != nil {
			http.Error(w, "Erro ao adicionar usuário: "+err.Error(), http.StatusInternalServerError)
			return
		}
	} else if req.Acao == "remover" {
		if err := exec.Command("smbpasswd", "-x", req.Nome).Run(); err != nil {
			http.Error(w, "Erro ao remover usuário: "+err.Error(), http.StatusInternalServerError)
			return
		}
	} else {
		http.Error(w, "Ação inválida", http.StatusBadRequest)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.Write([]byte(`{"status":"ok"}`))
}