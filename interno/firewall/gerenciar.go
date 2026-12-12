package firewall

import (
	"encoding/json"
	"net/http"
	"os/exec"
	"strconv"
	"strings"
)

type Regra struct {
	Porta     string `json:"porta"`
	Protocolo string `json:"protocolo"`
	Acao      string `json:"acao"`
	Origem    string `json:"origem"`
	Direcao   string `json:"direcao"`
}

func HandlerGerenciar(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Método não permitido", http.StatusMethodNotAllowed)
		return
	}

	var req struct {
		Acao  string `json:"acao"`
		Regra Regra  `json:"regra"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "JSON inválido", http.StatusBadRequest)
		return
	}

	backend, _ := detectarBackendAtivo()
	if backend == "" {
		http.Error(w, "Nenhum firewall ativo", http.StatusBadRequest)
		return
	}

	isNumero := true
	if _, err := strconv.Atoi(req.Regra.Porta); err != nil {
		isNumero = false
	}

	var cmd *exec.Cmd
	portaProto := req.Regra.Porta + "/" + req.Regra.Protocolo
	if req.Regra.Protocolo == "any" {
		portaProto = req.Regra.Porta
	}

	if backend == "ufw" {
		if req.Acao == "adicionar" {
			if req.Regra.Direcao == "out" {
				// Regra de SAÍDA: ufw deny out to any port 25 proto tcp
				if isNumero {
					cmd = exec.Command("ufw", req.Regra.Acao, "out", "to", "any", "port", req.Regra.Porta, "proto", req.Regra.Protocolo)
				} else {
					cmd = exec.Command("ufw", req.Regra.Acao, "out", req.Regra.Porta)
				}
			} else {
				// Regra de ENTRADA (padrão)
				if isNumero {
					if req.Regra.Origem != "" {
						cmd = exec.Command("ufw", req.Regra.Acao, "from", req.Regra.Origem, "to", "any", "port", req.Regra.Porta, "proto", req.Regra.Protocolo)
					} else {
						cmd = exec.Command("ufw", req.Regra.Acao, portaProto)
					}
				} else {
					if req.Regra.Origem != "" {
						cmd = exec.Command("ufw", req.Regra.Acao, "from", req.Regra.Origem, "to", "any", "app", req.Regra.Porta)
					} else {
						cmd = exec.Command("ufw", req.Regra.Acao, req.Regra.Porta)
					}
				}
			}
		} else if req.Acao == "remover" {
			if req.Regra.Direcao == "out" {
				if isNumero {
					cmd = exec.Command("ufw", "delete", req.Regra.Acao, "out", "to", "any", "port", req.Regra.Porta, "proto", req.Regra.Protocolo)
				} else {
					cmd = exec.Command("ufw", "delete", req.Regra.Acao, "out", req.Regra.Porta)
				}
			} else {
				if isNumero {
					if req.Regra.Origem != "" {
						cmd = exec.Command("ufw", "delete", req.Regra.Acao, "from", req.Regra.Origem, "to", "any", "port", req.Regra.Porta, "proto", req.Regra.Protocolo)
					} else {
						cmd = exec.Command("ufw", "delete", req.Regra.Acao, portaProto)
					}
				} else {
					if req.Regra.Origem != "" {
						cmd = exec.Command("ufw", "delete", req.Regra.Acao, "from", req.Regra.Origem, "to", "any", "app", req.Regra.Porta)
					} else {
						cmd = exec.Command("ufw", "delete", req.Regra.Acao, req.Regra.Porta)
					}
				}
			}
		}
	} else if backend == "firewalld" {
		richRule := ""
		if isNumero {
			if req.Regra.Origem != "" {
				richRule = `rule family="ipv4" source address="` + req.Regra.Origem + `" port protocol="` + req.Regra.Protocolo + `" port="` + req.Regra.Porta + `" accept`
			} else {
				richRule = `rule family="ipv4" port protocol="` + req.Regra.Protocolo + `" port="` + req.Regra.Porta + `" accept`
			}
		} else {
			if req.Acao == "adicionar" {
				cmd = exec.Command("firewall-cmd", "--permanent", "--add-service="+strings.ToLower(req.Regra.Porta))
			} else {
				cmd = exec.Command("firewall-cmd", "--permanent", "--remove-service="+strings.ToLower(req.Regra.Porta))
			}
		}

		if cmd == nil && richRule != "" {
			if req.Acao == "adicionar" {
				cmd = exec.Command("firewall-cmd", "--permanent", "--add-rich-rule="+richRule)
			} else {
				cmd = exec.Command("firewall-cmd", "--permanent", "--remove-rich-rule="+richRule)
			}
		}
	}

	if cmd == nil {
		http.Error(w, "Ação inválida", http.StatusBadRequest)
		return
	}

	if err := cmd.Run(); err != nil {
		http.Error(w, "Erro ao executar comando: "+err.Error(), http.StatusInternalServerError)
		return
	}

	if backend == "firewalld" {
		exec.Command("firewall-cmd", "--reload").Run()
	}

	invalidarCache()

	w.Header().Set("Content-Type", "application/json")
	w.Write([]byte(`{"status":"ok"}`))
}

func detectarBackendAtivo() (string, error) {
	if _, err := exec.LookPath("ufw"); err == nil {
		out, _ := exec.Command("ufw", "status").Output()
		if strings.Contains(string(out), "Status: active") {
			return "ufw", nil
		}
	}
	if _, err := exec.LookPath("firewall-cmd"); err == nil {
		out, _ := exec.Command("firewall-cmd", "--state").Output()
		if strings.TrimSpace(string(out)) == "running" {
			return "firewalld", nil
		}
	}
	return "", nil
}

func invalidarCache() {
	mu.Lock()
	cache = nil
	mu.Unlock()
}