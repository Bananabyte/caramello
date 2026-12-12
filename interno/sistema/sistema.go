package sistema

import (
	"bufio"
	"fmt"
	"net"
	"os"
	"strconv"
	"strings"
	"time"
)

type DadosSistema struct {
	Hostname   string  `json:"hostname"`
	Dominio    string  `json:"dominio"`
	IP         string  `json:"ip"`
	Gateway    string  `json:"gateway"`
	Subnet     string  `json:"subnet"`
	SO         string  `json:"so"`
	BiosVendor string  `json:"bios_vendor"`
	BiosVer    string  `json:"bios_version"`
	Hora       string  `json:"hora"`
	Temp       float64 `json:"temp"`
}

func ObterDados() DadosSistema {
	hostname, _ := os.Hostname()
	so := lerSO()
	biosVendor, biosVer := lerBIOS()
	hora := time.Now().Format("15:04:05")
	ip, gateway, subnet := lerRede()
	temp := lerTemperatura()

	return DadosSistema{
		Hostname: hostname,
		Dominio:  "(localdomain)", // Em sistemas reais, leria de /etc/resolv.conf ou /etc/hosts
		IP:       ip,
		Gateway:  gateway,
		Subnet:   subnet,
		SO:       so,
		BiosVendor: biosVendor,
		BiosVer:    biosVer,
		Hora:     hora,
		Temp:     temp,
	}
}

func lerSO() string {
	arquivo, err := os.Open("/etc/os-release")
	if err != nil {
		return "Linux"
	}
	defer arquivo.Close()

	scanner := bufio.NewScanner(arquivo)
	for scanner.Scan() {
		linha := scanner.Text()
		if strings.HasPrefix(linha, "PRETTY_NAME=") {
			nome := strings.TrimPrefix(linha, "PRETTY_NAME=")
			return strings.Trim(nome, "\"")
		}
	}
	return "Linux"
}

func lerRede() (string, string, string) {
	ip := "N/A"
	gateway := "N/A"
	subnet := "/24"

	// 1. Pega o IP real da interface principal
	addrs, err := net.InterfaceAddrs()
	if err == nil {
		for _, addr := range addrs {
			if ipnet, ok := addr.(*net.IPNet); ok && !ipnet.IP.IsLoopback() {
				if ipnet.IP.To4() != nil {
					ip = ipnet.IP.String()
					ones, _ := ipnet.Mask.Size()
					subnet = "/" + strconv.Itoa(ones)
					break
				}
			}
		}
	}

	// 2. Pega o Gateway padrão (convertendo o Hexadecimal)
	arquivo, err := os.Open("/proc/net/route")
	if err == nil {
		defer arquivo.Close()
		scanner := bufio.NewScanner(arquivo)
		for scanner.Scan() {
			campos := strings.Fields(scanner.Text())
			if len(campos) > 2 && campos[1] == "00000000" {
				hexGw := campos[2]
				if len(hexGw) == 8 {
					gwInt, _ := strconv.ParseUint(hexGw, 16, 32)
					// Reorganiza os bytes para o formato IPv4 (Little Endian para Big Endian)
					gateway = fmt.Sprintf("%d.%d.%d.%d",
						byte(gwInt), byte(gwInt>>8), byte(gwInt>>16), byte(gwInt>>24))
				}
				break
			}
		}
	}

	return ip, gateway, subnet
}

func lerTemperatura() float64 {
	// Tenta ler o sensor do kernel. Se estiver em VM e não existir, tenta o hwmon.
	arquivo, err := os.Open("/sys/class/thermal/thermal_zone0/temp")
	if err == nil {
		defer arquivo.Close()
		scanner := bufio.NewScanner(arquivo)
		if scanner.Scan() {
			val, _ := strconv.ParseFloat(scanner.Text(), 64)
			return val / 1000.0
		}
	}
	return 0 // Se não achar o sensor, retorna 0 para o frontend avisar.
}

func lerBIOS() (string, string) {
	vendorBytes, err := os.ReadFile("/sys/class/dmi/id/bios_vendor")
	if err != nil {
		return "Desconhecido", "N/A"
	}
	versionBytes, err := os.ReadFile("/sys/class/dmi/id/bios_version")
	if err != nil {
		return strings.TrimSpace(string(vendorBytes)), "N/A"
	}

	return strings.TrimSpace(string(vendorBytes)), strings.TrimSpace(string(versionBytes))
}
