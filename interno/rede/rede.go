package rede

import (
	"encoding/json"
	"net/http"
	"os"
	"os/exec"
	"strconv"
	"strings"
	"sync"
	"time"
)

type Interface struct {
	Nome     string `json:"nome"`
	IP       string `json:"ip"`
	MAC      string `json:"mac"`
	Status   string `json:"status"`
	RX       uint64 `json:"rx"`
	TX       uint64 `json:"tx"`
}

type cacheItem struct {
	dados  []Interface
	expira time.Time
}

var (
	mu    sync.Mutex
	cache *cacheItem
	ttl   = 5 * time.Second
)

func ObterDados() []Interface {
	mu.Lock()
	if cache != nil && time.Now().Before(cache.expira) {
		d := cache.dados
		mu.Unlock()
		return d
	}
	mu.Unlock()

	ifaces := lerInterfaces()
	
	mu.Lock()
	cache = &cacheItem{dados: ifaces, expira: time.Now().Add(ttl)}
	mu.Unlock()

	return ifaces
}

func lerInterfaces() []Interface {
	lista := []Interface{}
	
	entradas, err := os.ReadDir("/sys/class/net")
	if err != nil { return lista }

	for _, e := range entradas {
		nome := e.Name()
		if nome == "lo" { continue }

		iface := Interface{Nome: nome}

		if mac, err := os.ReadFile("/sys/class/net/" + nome + "/address"); err == nil {
			iface.MAC = strings.TrimSpace(string(mac))
		}

		if status, err := os.ReadFile("/sys/class/net/" + nome + "/operstate"); err == nil {
			iface.Status = strings.TrimSpace(string(status))
		}

		out, err := exec.Command("ip", "-4", "addr", "show", nome).Output()
		if err == nil {
			linhas := strings.Split(string(out), "\n")
			for _, l := range linhas {
				if strings.Contains(l, "inet ") {
					partes := strings.Fields(l)
					if len(partes) >= 2 {
						iface.IP = strings.Split(partes[1], "/")[0]
					}
				}
			}
		}

		if rx, err := os.ReadFile("/sys/class/net/" + nome + "/statistics/rx_bytes"); err == nil {
			iface.RX, _ = strconv.ParseUint(strings.TrimSpace(string(rx)), 10, 64)
		}
		if tx, err := os.ReadFile("/sys/class/net/" + nome + "/statistics/tx_bytes"); err == nil {
			iface.TX, _ = strconv.ParseUint(strings.TrimSpace(string(tx)), 10, 64)
		}

		lista = append(lista, iface)
	}
	return lista
}

type RequisicaoRede struct {
	Acao       string `json:"acao"` // "verificar", "configurar_ip", "criar_bridge", "criar_vlan"
	Interface  string `json:"interface"`
	Modo       string `json:"modo"`
	IP         string `json:"ip"`
	Gateway    string `json:"gateway"`
	DNS        string `json:"dns"`
	NomeVlan   string `json:"nome_vlan"`
	IDVlan     string `json:"id_vlan"`
	NomeBridge string `json:"nome_bridge"`
}

func HandlerGerenciar(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Método não permitido", http.StatusMethodNotAllowed)
		return
	}

	// 1. Verifica se o nmcli existe
	if _, err := exec.LookPath("nmcli"); err != nil {
		http.Error(w, "NMCLI_AUSENTE", http.StatusNotImplemented) // 501
		return
	}

	var req RequisicaoRede
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "JSON inválido", http.StatusBadRequest)
		return
	}

	var err error
	switch req.Acao {
	case "verificar":
		// Apenas para o frontend saber que o nmcli está ok
		w.Write([]byte(`{"status":"ok"}`))
		return
	case "configurar_ip":
		err = configurarIP(req.Interface, req.Modo, req.IP, req.Gateway, req.DNS)
	case "criar_bridge":
		err = criarBridge(req.NomeBridge, req.Interface)
	case "criar_vlan":
		err = criarVLAN(req.Interface, req.NomeVlan, req.IDVlan)
	default:
		http.Error(w, "Ação inválida", http.StatusBadRequest)
		return
	}

	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	mu.Lock()
	cache = nil
	mu.Unlock()

	w.Header().Set("Content-Type", "application/json")
	w.Write([]byte(`{"status":"ok"}`))
}

func configurarIP(iface, modo, ip, gateway, dns string) error {
	out, err := exec.Command("nmcli", "-t", "-f", "NAME", "device", "show", iface).Output()
	if err != nil { return err }
	
	linhas := strings.Split(string(out), "\n")
	conexao := iface
	if len(linhas) > 0 && strings.TrimSpace(linhas[0]) != "" {
		conexao = strings.TrimSpace(linhas[0])
	}

	if modo == "dhcp" {
		exec.Command("nmcli", "con", "mod", conexao, "ipv4.method", "auto").Run()
	} else {
		exec.Command("nmcli", "con", "mod", conexao, "ipv4.method", "manual").Run()
		exec.Command("nmcli", "con", "mod", conexao, "ipv4.addresses", ip).Run()
		if gateway != "" {
			exec.Command("nmcli", "con", "mod", conexao, "ipv4.gateway", gateway).Run()
		}
		if dns != "" {
			exec.Command("nmcli", "con", "mod", conexao, "ipv4.dns", dns).Run()
		}
	}
	return exec.Command("nmcli", "con", "up", conexao).Run()
}

func criarBridge(nomeBridge, iface string) error {
	if err := exec.Command("nmcli", "con", "add", "type", "bridge", "con-name", nomeBridge, "ifname", nomeBridge).Run(); err != nil {
		return err
	}
	return exec.Command("nmcli", "con", "add", "type", "bridge-slave", "con-name", iface+"-slave", "ifname", iface, "master", nomeBridge).Run()
}

func criarVLAN(iface, nomeVlan, idVlan string) error {
	if nomeVlan == "" { nomeVlan = iface + "." + idVlan }
	return exec.Command("nmcli", "con", "add", "type", "vlan", "con-name", nomeVlan, "ifname", nomeVlan, "dev", iface, "id", idVlan).Run()
}