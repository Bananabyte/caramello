package sistema

import (
	"bufio"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"strconv"
	"strings"
	"time"

	"meu-painel/config"
	"meu-painel/system"
)

type SensorTemperatura struct {
	Nome  string  `json:"nome"`
	Graus float64 `json:"graus"`
}

type InfoSistema struct {
	Hostname     string              `json:"hostname"`
	Workgroup    string              `json:"workgroup"`
	SambaAtivo   bool                `json:"samba_ativo"`
	SO           string              `json:"so"`
	Kernel       string              `json:"kernel"`
	Arquitetura  string              `json:"arquitetura"`
	Uptime       string              `json:"uptime"`
	Virtualizado bool                `json:"virtualizado"`
	Ambiente     string              `json:"ambiente"`
	Temperatura  string              `json:"temperatura"`
	TempGraus    float64             `json:"temp_graus"`
	Sensores     []SensorTemperatura `json:"sensores"`
}

var (
	regexHostname  = regexp.MustCompile(`^[a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?$`)
	regexWorkgroup = regexp.MustCompile(`^[a-zA-Z0-9_\-]{1,15}$`)
)

// RegistrarRotas adiciona os endpoints nativos do card Sistema ao roteador HTTP.
func RegistrarRotas(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/cards/sistema", handleInfoSistema)
	mux.HandleFunc("POST /api/cards/sistema/identidade", handleSalvarIdentidade)
}

func handleInfoSistema(w http.ResponseWriter, r *http.Request) {
	if cached, ok := system.CacheObter("card:sistema:info"); ok {
		responderJSON(w, http.StatusOK, cached)
		return
	}

	dados := coletarInfoSistema()
	system.CacheSalvar("card:sistema:info", dados, 5*time.Second)
	responderJSON(w, http.StatusOK, dados)
}

func handleSalvarIdentidade(w http.ResponseWriter, r *http.Request) {
	ip := config.ExtrairIP(r)

	var req struct {
		Hostname  string `json:"hostname"`
		Workgroup string `json:"workgroup"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&req); err != nil {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": "Requisição inválida"})
		return
	}

	novoHost := strings.TrimSpace(req.Hostname)
	novoWG := strings.ToUpper(strings.TrimSpace(req.Workgroup))

	if novoHost == "" || !regexHostname.MatchString(novoHost) {
		responderJSON(w, http.StatusBadRequest, map[string]any{
			"ok":   false,
			"erro": "Hostname inválido. Use apenas letras, números e hífen (máx. 63 caracteres).",
		})
		return
	}

	if novoWG != "" && !regexWorkgroup.MatchString(novoWG) {
		responderJSON(w, http.StatusBadRequest, map[string]any{
			"ok":   false,
			"erro": "Workgroup inválido. Use até 15 caracteres (letras, números, hífen ou _).",
		})
		return
	}

	hostAtual, _ := os.Hostname()
	if novoHost != hostAtual {
		if err := aplicarHostname(novoHost); err != nil {
			responderJSON(w, http.StatusInternalServerError, map[string]any{"ok": false, "erro": err.Error()})
			return
		}
		system.RegistrarAuditoria(ip, "SISTEMA", "ALTERAR_HOSTNAME", fmt.Sprintf("%s -> %s", hostAtual, novoHost))
	}

	if novoWG != "" {
		wgAtual, sambaExiste := lerWorkgroupSamba()
		if sambaExiste && novoWG != wgAtual {
			if err := aplicarWorkgroupSamba(novoWG); err != nil {
				responderJSON(w, http.StatusInternalServerError, map[string]any{"ok": false, "erro": err.Error()})
				return
			}
			system.RegistrarAuditoria(ip, "SISTEMA", "ALTERAR_WORKGROUP", fmt.Sprintf("%s -> %s", wgAtual, novoWG))
		}
	}

	system.CacheRemover("card:sistema:info")
	responderJSON(w, http.StatusOK, map[string]any{
		"ok":       true,
		"mensagem": "Identidade do servidor atualizada com sucesso.",
	})
}

func aplicarHostname(novoHost string) error {
	if _, err := exec.LookPath("hostnamectl"); err == nil {
		if out, err := exec.Command("hostnamectl", "set-hostname", novoHost).CombinedOutput(); err != nil {
			return fmt.Errorf("falha no hostnamectl: %s (%w)", strings.TrimSpace(string(out)), err)
		}
	} else {
		if err := os.WriteFile("/etc/hostname", []byte(novoHost+"\n"), 0644); err != nil {
			return fmt.Errorf("falha ao gravar /etc/hostname: %w", err)
		}
		_ = exec.Command("hostname", novoHost).Run()
	}

	// Atualiza referência local em /etc/hosts se existir entrada 127.0.1.1
	if dadosHosts, err := os.ReadFile("/etc/hosts"); err == nil {
		linhas := strings.Split(string(dadosHosts), "\n")
		alterado := false
		for i, linha := range linhas {
			trim := strings.TrimSpace(linha)
			if strings.HasPrefix(trim, "127.0.1.1") {
				linhas[i] = "127.0.1.1\t" + novoHost
				alterado = true
			}
		}
		if alterado {
			_ = os.WriteFile("/etc/hosts", []byte(strings.Join(linhas, "\n")), 0644)
		}
	}

	return nil
}

func lerWorkgroupSamba() (string, bool) {
	caminhoSmb := "/etc/samba/smb.conf"
	dados, err := os.ReadFile(caminhoSmb)
	if err != nil {
		return "WORKGROUP", false
	}

	linhas := strings.Split(string(dados), "\n")
	for _, linha := range linhas {
		trim := strings.TrimSpace(linha)
		if strings.HasPrefix(trim, "#") || strings.HasPrefix(trim, ";") {
			continue
		}
		partes := strings.SplitN(trim, "=", 2)
		if len(partes) == 2 && strings.EqualFold(strings.TrimSpace(partes[0]), "workgroup") {
			return strings.ToUpper(strings.TrimSpace(partes[1])), true
		}
	}
	return "WORKGROUP", true
}

func aplicarWorkgroupSamba(novoWG string) error {
	caminhoSmb := "/etc/samba/smb.conf"
	dados, err := os.ReadFile(caminhoSmb)
	if err != nil {
		return fmt.Errorf("arquivo %s não encontrado", caminhoSmb)
	}

	linhas := strings.Split(string(dados), "\n")
	encontrou := false
	novaLista := make([]string, 0, len(linhas)+1)

	for _, linha := range linhas {
		trim := strings.TrimSpace(linha)
		if !strings.HasPrefix(trim, "#") && !strings.HasPrefix(trim, ";") {
			partes := strings.SplitN(trim, "=", 2)
			if len(partes) == 2 && strings.EqualFold(strings.TrimSpace(partes[0]), "workgroup") {
				novaLista = append(novaLista, "   workgroup = "+novoWG)
				encontrou = true
				continue
			}
		}
		novaLista = append(novaLista, linha)
		if !encontrou && strings.EqualFold(trim, "[global]") {
			novaLista = append(novaLista, "   workgroup = "+novoWG)
			encontrou = true
		}
	}

	if err := os.WriteFile(caminhoSmb, []byte(strings.Join(novaLista, "\n")), 0644); err != nil {
		return fmt.Errorf("falha ao salvar %s: %w", caminhoSmb, err)
	}

	// Recarrega o serviço smbd caso esteja instalado e ativo
	if _, err := exec.LookPath("systemctl"); err == nil {
		_ = exec.Command("systemctl", "reload", "smbd").Run()
	}
	return nil
}

func coletarInfoSistema() InfoSistema {
	hostname, err := os.Hostname()
	if err != nil || strings.TrimSpace(hostname) == "" {
		hostname = "servidor-linux"
	}

	workgroup, sambaAtivo := lerWorkgroupSamba()
	so := lerSistemaOperacional()
	kernel := lerKernel()
	uptime := lerUptime()
	virt, ambiente := detectarVirtualizacao()
	tempTexto, tempMax, sensores := lerTemperaturas(virt)

	return InfoSistema{
		Hostname:     hostname,
		Workgroup:    workgroup,
		SambaAtivo:   sambaAtivo,
		SO:           so,
		Kernel:       kernel,
		Arquitetura:  runtime.GOARCH,
		Uptime:       uptime,
		Virtualizado: virt,
		Ambiente:     ambiente,
		Temperatura:  tempTexto,
		TempGraus:    tempMax,
		Sensores:     sensores,
	}
}

func lerSistemaOperacional() string {
	arquivo, err := os.Open("/etc/os-release")
	if err != nil {
		return "Linux"
	}
	defer arquivo.Close()

	scanner := bufio.NewScanner(arquivo)
	for scanner.Scan() {
		linha := scanner.Text()
		if strings.HasPrefix(linha, "PRETTY_NAME=") {
			valor := strings.TrimPrefix(linha, "PRETTY_NAME=")
			valor = strings.Trim(valor, `"`)
			if valor != "" {
				return valor
			}
		}
	}
	return "Linux"
}

func lerKernel() string {
	dados, err := os.ReadFile("/proc/sys/kernel/osrelease")
	if err != nil {
		return "N/A"
	}
	return strings.TrimSpace(string(dados))
}

func lerUptime() string {
	dados, err := os.ReadFile("/proc/uptime")
	if err != nil {
		return "N/A"
	}
	campos := strings.Fields(string(dados))
	if len(campos) == 0 {
		return "N/A"
	}
	segundosFloat, err := strconv.ParseFloat(campos[0], 64)
	if err != nil {
		return "N/A"
	}

	totalSeg := int64(segundosFloat)
	dias := totalSeg / 86400
	horas := (totalSeg % 86400) / 3600
	minutos := (totalSeg % 3600) / 60

	if dias > 0 {
		return fmt.Sprintf("%dd %dh %dm", dias, horas, minutos)
	}
	if horas > 0 {
		return fmt.Sprintf("%dh %dm", horas, minutos)
	}
	return fmt.Sprintf("%dm", minutos)
}

func detectarVirtualizacao() (bool, string) {
	if cpuinfo, err := os.ReadFile("/proc/cpuinfo"); err == nil {
		if strings.Contains(string(cpuinfo), "hypervisor") {
			vendor := lerVendorDMI()
			if vendor != "" {
				return true, "Virtualizado (" + vendor + ")"
			}
			return true, "Virtualizado"
		}
	}

	vendor := lerVendorDMI()
	lower := strings.ToLower(vendor)
	for _, assinatura := range []string{"qemu", "kvm", "vmware", "virtualbox", "hyper-v", "xen", "proxmox", "bochs"} {
		if strings.Contains(lower, assinatura) {
			return true, "Virtualizado (" + vendor + ")"
		}
	}

	if vendor != "" {
		return false, "Físico (" + vendor + ")"
	}
	return false, "Hardware Físico"
}

func lerVendorDMI() string {
	for _, arquivo := range []string{"/sys/class/dmi/id/product_name", "/sys/class/dmi/id/sys_vendor"} {
		if dados, err := os.ReadFile(arquivo); err == nil {
			texto := strings.TrimSpace(string(dados))
			if texto != "" && texto != "To Be Filled By O.E.M." && texto != "System Product Name" {
				return texto
			}
		}
	}
	return ""
}

func lerTemperaturas(virtualizado bool) (string, float64, []SensorTemperatura) {
	var sensores []SensorTemperatura
	var maiorTemp float64

	zonas, _ := filepath.Glob("/sys/class/thermal/thermal_zone*")
	for _, zona := range zonas {
		tempBytes, err := os.ReadFile(filepath.Join(zona, "temp"))
		if err != nil {
			continue
		}
		milli, err := strconv.ParseFloat(strings.TrimSpace(string(tempBytes)), 64)
		if err != nil || milli <= 0 {
			continue
		}
		graus := milli / 1000.0
		if graus > 150 {
			continue
		}

		tipo := filepath.Base(zona)
		if tipoBytes, err := os.ReadFile(filepath.Join(zona, "type")); err == nil {
			t := strings.TrimSpace(string(tipoBytes))
			if t != "" {
				tipo = t
			}
		}

		grausArred := float64(int(graus*10+0.5)) / 10.0
		sensores = append(sensores, SensorTemperatura{
			Nome:  tipo,
			Graus: grausArred,
		})
		if grausArred > maiorTemp {
			maiorTemp = grausArred
		}
	}

	if len(sensores) == 0 {
		inputs, _ := filepath.Glob("/sys/class/hwmon/hwmon*/temp*_input")
		for _, inp := range inputs {
			tempBytes, err := os.ReadFile(inp)
			if err != nil {
				continue
			}
			milli, err := strconv.ParseFloat(strings.TrimSpace(string(tempBytes)), 64)
			if err != nil || milli <= 0 {
				continue
			}
			graus := milli / 1000.0
			if graus > 150 {
				continue
			}

			dirHwmon := filepath.Dir(inp)
			base := strings.TrimSuffix(filepath.Base(inp), "_input")
			nomeSensor := base

			if labelBytes, err := os.ReadFile(filepath.Join(dirHwmon, base+"_label")); err == nil {
				l := strings.TrimSpace(string(labelBytes))
				if l != "" {
					nomeSensor = l
				}
			} else if nameBytes, err := os.ReadFile(filepath.Join(dirHwmon, "name")); err == nil {
				n := strings.TrimSpace(string(nameBytes))
				if n != "" {
					nomeSensor = n
				}
			}

			grausArred := float64(int(graus*10+0.5)) / 10.0
			sensores = append(sensores, SensorTemperatura{
				Nome:  nomeSensor,
				Graus: grausArred,
			})
			if grausArred > maiorTemp {
				maiorTemp = grausArred
			}
		}
	}

	if len(sensores) == 0 {
		if virtualizado {
			return "N/A (VM)", 0, []SensorTemperatura{}
		}
		return "N/A", 0, []SensorTemperatura{}
	}

	return fmt.Sprintf("%.1f °C", maiorTemp), maiorTemp, sensores
}

func responderJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}
