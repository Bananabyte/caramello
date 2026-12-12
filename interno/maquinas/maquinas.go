package maquinas

import (
	"bufio"
	"encoding/json"
	"net"
	"net/http"
	"os"
	"os/exec"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"
)

type Maquina struct {
	IP         string    `json:"ip"`
	MAC        string    `json:"mac"`
	Hostname   string    `json:"hostname"`
	Fabricante string    `json:"fabricante"`
	Tipo       string    `json:"tipo"`
	Online     bool      `json:"online"`
	UltimaVez  time.Time `json:"-"`
}

var (
	mu             sync.Mutex
	maquinasVistas = make(map[string]*Maquina) // Chave: MAC
)

func ObterDados() []Maquina {
	mu.Lock()
	defer mu.Unlock()

	var lista []Maquina
	agora := time.Now()

	for mac, m := range maquinasVistas {
		// Se a máquina está offline há mais de 10 minutos, remove da memória
		if !m.Online && agora.Sub(m.UltimaVez) > 10*time.Minute {
			delete(maquinasVistas, mac)
			continue
		}
		lista = append(lista, *m)
	}

	// Ordena: Online primeiro, depois por IP
	sort.Slice(lista, func(i, j int) bool {
		if lista[i].Online != lista[j].Online {
			return lista[i].Online
		}
		return lista[i].IP < lista[j].IP
	})

	// Se a lista estiver vazia (primeira execução), tenta ler a tabela ARP padrão
	if len(lista) == 0 {
		lerArpPadrao()
		// Precisa liberar o lock momentaneamente para ler o mapa atualizado
		// Como estamos dentro do lock, a função lerArpPadrao não deve tentar lockar de novo.
		// Faremos a leitura direta aqui.
		for _, m := range maquinasVistas {
			lista = append(lista, *m)
		}
	}

	return lista
}

func HandlerEscanear(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Método não permitido", http.StatusMethodNotAllowed)
		return
	}

	cmd := exec.Command("arp-scan", "--localnet")
	out, err := cmd.Output()
	if err != nil {
		http.Error(w, "arp-scan falhou: "+err.Error(), http.StatusInternalServerError)
		return
	}

	// Antes do scan, marca todas as máquinas conhecidas como offline
	mu.Lock()
	for _, m := range maquinasVistas {
		m.Online = false
	}
	mu.Unlock()

	// Processa a saída do scan e atualiza/adiciona as máquinas encontradas
	parseArpScan(string(out))

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"status": "ok"})
}

func parseArpScan(saida string) {
	scanner := bufio.NewScanner(strings.NewReader(saida))
	re := regexp.MustCompile(`^(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\s+([0-9a-fA-F:]{17})\s+(.+)$`)

	mu.Lock()
	defer mu.Unlock()

	for scanner.Scan() {
		linha := strings.TrimSpace(scanner.Text())
		if linha == "" || strings.HasPrefix(linha, "Interface") || strings.HasPrefix(linha, "Starting") || strings.HasPrefix(linha, "Ending") || strings.Contains(linha, "packets") {
			continue
		}

		matches := re.FindStringSubmatch(linha)
		if len(matches) == 4 {
			ip := matches[1]
			mac := matches[2]
			fabricanteScan := matches[3]

			hostname := ip
			if nomes, err := net.LookupAddr(ip); err == nil && len(nomes) > 0 {
				hostname = strings.TrimSuffix(nomes[0], ".")
			}

			fabricante := obterFabricante(mac, fabricanteScan)
			tipo := classificarTipo(fabricante, ip)

			// Atualiza ou adiciona a máquina no mapa
			maquinasVistas[mac] = &Maquina{
				IP: ip, MAC: mac, Hostname: hostname, Fabricante: fabricante, Tipo: tipo,
				Online: true, UltimaVez: time.Now(),
			}
		}
	}
}

func lerArpPadrao() {
	maquinas := []Maquina{}
	
	arq, err := os.Open("/proc/net/arp")
	if err != nil { return }
	defer arq.Close()

	scanner := bufio.NewScanner(arq)
	primeira := true
	for scanner.Scan() {
		linha := strings.TrimSpace(scanner.Text())
		if primeira { primeira = false; continue }
		if linha == "" { continue }

		campos := strings.Fields(linha)
		if len(campos) >= 4 {
			ip := campos[0]
			mac := campos[3]
			if mac == "00:00:00:00:00:00" { continue }

			hostname := ip
			if nomes, err := net.LookupAddr(ip); err == nil && len(nomes) > 0 {
				hostname = strings.TrimSuffix(nomes[0], ".")
			}

			fabricante := obterFabricante(mac, "")
			tipo := classificarTipo(fabricante, ip)

			maquinas = append(maquinas, Maquina{
				IP: ip, MAC: mac, Hostname: hostname, Fabricante: fabricante, Tipo: tipo,
				Online: true, UltimaVez: time.Now(),
			})
		}
	}

	// Adiciona ao mapa global (assumindo que o lock já está sendo segurado por ObterDados)
	for _, m := range maquinas {
		mCopiado := m
		maquinasVistas[m.MAC] = &mCopiado
	}
}

func obterFabricante(mac string, fabricanteScan string) string {
	fabricanteScan = strings.ReplaceAll(fabricanteScan, "(Unknown: locally administered)", "Desconhecido (MAC Virtual)")
	fabricanteScan = strings.ReplaceAll(fabricanteScan, "(Unknown)", "Desconhecido")
	fabricanteScan = strings.ReplaceAll(fabricanteScan, "(Dup: 2)", "")

	if fabricanteScan != "" && fabricanteScan != "Desconhecido" && fabricanteScan != "Desconhecido (MAC Virtual)" {
		return fabricanteScan
	}

	prefixo := strings.ToUpper(strings.ReplaceAll(mac, ":", ""))[:6]
	switch prefixo {
	case "000C29", "005056", "080027": return "VMware"
	case "00155D": return "Hyper-V"
	case "525400": return "QEMU/KVM"
	case "B827EB": return "Raspberry Pi"
	case "3C5A37", "001A11", "001B63", "F4F5D8": return "Apple"
	case "0018E7", "0021CC", "001C9A": return "Samsung"
	case "0016DB": return "Motorola"
	case "001E75": return "Cisco"
	case "000D3A", "0017FA": return "Microsoft"
	}
	return "Desconhecido"
}

func classificarTipo(fabricante, ip string) string {
	f := strings.ToLower(fabricante)
	if strings.Contains(f, "apple") || strings.Contains(f, "samsung") || 
	   strings.Contains(f, "motorola") || strings.Contains(f, "xiaomi") || 
	   strings.Contains(f, "lg") || strings.Contains(f, "hon hai") {
		return "Smartphone"
	}
	if strings.Contains(f, "vmware") || strings.Contains(f, "hyper-v") || strings.Contains(f, "qemu") {
		return "VM"
	}
	if strings.Contains(f, "cisco") || strings.Contains(f, "ubiquiti") || strings.Contains(f, "tp-link") {
		return "Gateway"
	}
	if strings.Contains(f, "hp") || strings.Contains(f, "canon") || strings.Contains(f, "epson") || strings.Contains(f, "brother") {
		return "Impressora"
	}
	if strings.HasSuffix(ip, ".1") || strings.HasSuffix(ip, ".254") {
		return "Gateway"
	}
	return "Host"
}