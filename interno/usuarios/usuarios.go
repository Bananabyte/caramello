package usuarios

import (
	"bufio"
	"encoding/json"
	"net/http"
	"os"
	"os/exec"
	"strconv"
	"strings"
	"time"
)

type UsuarioLinux struct {
	Nome      string   `json:"nome"`
	UID       string   `json:"uid"`
	Grupos    []string `json:"grupos"`
	Bloqueado bool     `json:"bloqueado"`
}

type UsuarioRequest struct {
	Acao        string   `json:"acao"`
	Nome        string   `json:"nome"`
	Senha       string   `json:"senha,omitempty"`
	Grupos      []string `json:"grupos,omitempty"`
	ForcarTroca bool     `json:"forcar_troca,omitempty"`
	DiasExpirar int      `json:"dias_expirar,omitempty"`
	DiasInativo int      `json:"dias_inativo,omitempty"`
}

func HandlerUsuarios(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	if r.Method == http.MethodGet {
		json.NewEncoder(w).Encode(listarUsuarios())
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Método não permitido", http.StatusMethodNotAllowed)
		return
	}

	var req UsuarioRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "JSON inválido", http.StatusBadRequest)
		return
	}

	var err error
	switch req.Acao {
	case "adicionar":
		err = adicionarUsuario(req.Nome, req.Senha, req.Grupos)
	case "remover":
		err = removerUsuario(req.Nome)
	case "alterar_senha":
		err = alterarSenha(req.Nome, req.Senha, req.ForcarTroca, req.DiasExpirar, req.DiasInativo)
	case "bloquear":
		err = exec.Command("usermod", "-L", req.Nome).Run()
	case "desbloquear":
		err = exec.Command("usermod", "-U", req.Nome).Run()
	case "resetar_falhas":
		// Tenta faillock (Debian/Ubuntu moderno) e depois pam_tally2 (antigo)
		if err := exec.Command("faillock", "--user", req.Nome, "--reset").Run(); err != nil {
			err = exec.Command("pam_tally2", "-u", req.Nome, "-r").Run()
		}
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

func listarUsuarios() []UsuarioLinux {
	usuarios := []UsuarioLinux{}
	
	arq, err := os.Open("/etc/passwd")
	if err != nil { return usuarios }
	defer arq.Close()

	scanner := bufio.NewScanner(arq)
	for scanner.Scan() {
		linha := strings.TrimSpace(scanner.Text())
		if linha == "" || strings.HasPrefix(linha, "#") { continue }
		
		campos := strings.Split(linha, ":")
		if len(campos) >= 4 {
			nome := campos[0]
			uid := campos[2]
			if len(uid) >= 4 && uid[0] >= '1' && nome != "nobody" {
				grupos := obterGruposDoUsuario(nome)
				bloqueado := verificarBloqueio(nome)
				usuarios = append(usuarios, UsuarioLinux{Nome: nome, UID: uid, Grupos: grupos, Bloqueado: bloqueado})
			}
		}
	}
	return usuarios
}

func obterGruposDoUsuario(nome string) []string {
	grupos := []string{}
	out, err := exec.Command("id", "-nG", nome).Output()
	if err == nil {
		campos := strings.Fields(string(out))
		for _, g := range campos {
			if g != nome {
				grupos = append(grupos, g)
			}
		}
	}
	return grupos
}

func verificarBloqueio(nome string) bool {
	// passwd -S retorna algo como "user L 01/01/2023 0 99999 7 -1"
	// A letra "L" significa bloqueado.
	out, err := exec.Command("passwd", "-S", nome).Output()
	if err == nil {
		campos := strings.Fields(string(out))
		if len(campos) >= 2 && campos[1] == "L" {
			return true
		}
	}
	return false
}

func adicionarUsuario(nome, senha string, grupos []string) error {
	if err := exec.Command("useradd", "-m", "-s", "/bin/bash", nome).Run(); err != nil {
		return err
	}
	for _, g := range grupos {
		exec.Command("usermod", "-aG", g, nome).Run()
	}
	if senha != "" {
		cmd := exec.Command("chpasswd")
		cmd.Stdin = strings.NewReader(nome + ":" + senha)
		if err := cmd.Run(); err != nil { return err }
	}
	return nil
}

func alterarSenha(nome, senha string, forcarTroca bool, diasExpirar int, diasInativo int) error {
	cmd := exec.Command("chpasswd")
	cmd.Stdin = strings.NewReader(nome + ":" + senha)
	if err := cmd.Run(); err != nil {
		return err
	}

	if forcarTroca {
		if err := exec.Command("chage", "-d", "0", nome).Run(); err != nil {
			return err
		}
	} else {
		hoje := time.Now().Format("2006-01-02")
		exec.Command("chage", "-d", hoje, nome).Run()
	}

	if diasExpirar > 0 {
		exec.Command("chage", "-M", strconv.Itoa(diasExpirar), nome).Run()
	}

	if diasInativo > 0 {
		exec.Command("chage", "-I", strconv.Itoa(diasInativo), nome).Run()
	}

	return nil
}

func removerUsuario(nome string) error {
	return exec.Command("userdel", "-r", nome).Run()
}