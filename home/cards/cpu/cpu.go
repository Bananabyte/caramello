package cpu

import (
	"bufio"
	"encoding/json"
	"net/http"
	"os"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"meu-painel/system"
)

type ProcessoCPU struct {
	PID  string  `json:"pid"`
	Nome string  `json:"nome"`
	CPU  float64 `json:"cpu"`
}

type InfoCPU struct {
	Modelo  string `json:"modelo"`
	Clock   string `json:"clock"`
	Nucleos int    `json:"nucleos"`
	Threads int    `json:"threads"`
}

type MetricasCPU struct {
	UsoPercent float64       `json:"uso_percent"`
	Info       InfoCPU       `json:"info"`
	Load1      string        `json:"load_1"`
	Load5      string        `json:"load_5"`
	Load15     string        `json:"load_15"`
	Processos  []ProcessoCPU `json:"processos"`
}

var (
	muCPU          sync.Mutex
	ultimosProcs   = make(map[string]float64)
	ultimoTotalCPU float64
	ultimoIdleCPU  float64
)

// RegistrarRotas adiciona os endpoints nativos do card CPU ao roteador HTTP.
func RegistrarRotas(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/cards/cpu", handleMetricasCPU)
}

func handleMetricasCPU(w http.ResponseWriter, r *http.Request) {
	if cached, ok := system.CacheObter("card:cpu:metricas"); ok {
		responderJSON(w, http.StatusOK, cached)
		return
	}

	dados := coletarMetricasCPU()
	system.CacheSalvar("card:cpu:metricas", dados, 1500*time.Millisecond)
	responderJSON(w, http.StatusOK, dados)
}

func coletarMetricasCPU() MetricasCPU {
	muCPU.Lock()
	defer muCPU.Unlock()

	// 1. Lê tempos de CPU de cada processo diretamente de /proc/[pid]/stat
	dirs, _ := os.ReadDir("/proc")
	temposAtuais := make(map[string]float64)
	nomesAtuais := make(map[string]string)

	for _, dir := range dirs {
		if !dir.IsDir() {
			continue
		}
		pid := dir.Name()
		if _, err := strconv.Atoi(pid); err != nil {
			continue
		}

		dados, err := os.ReadFile("/proc/" + pid + "/stat")
		if err != nil {
			continue
		}
		linha := string(dados)

		inicio := strings.Index(linha, "(")
		fim := strings.LastIndex(linha, ")")
		if inicio == -1 || fim == -1 || fim <= inicio {
			continue
		}
		nome := linha[inicio+1 : fim]

		partes := strings.Fields(linha[fim+1:])
		if len(partes) < 13 {
			continue
		}

		utime, _ := strconv.ParseFloat(partes[11], 64)
		stime, _ := strconv.ParseFloat(partes[12], 64)
		temposAtuais[pid] = utime + stime
		nomesAtuais[pid] = nome
	}

	// 2. Delta global dos processos
	var deltaGlobalProcessos float64
	for pid, tempoAtual := range temposAtuais {
		if tempoAnterior, existe := ultimosProcs[pid]; existe && tempoAtual >= tempoAnterior {
			deltaGlobalProcessos += (tempoAtual - tempoAnterior)
		}
	}

	// 3. Uso global real da CPU via /proc/stat (0% a 100% normalizado)
	idle, total := lerEstatisticasCPU()
	var usoCPU float64
	if ultimoTotalCPU > 0 {
		deltaTotal := total - ultimoTotalCPU
		deltaIdle := idle - ultimoIdleCPU
		if deltaTotal > 0 {
			usoCPU = 100.0 * (1.0 - (deltaIdle / deltaTotal))
		}
	}
	if usoCPU < 0 {
		usoCPU = 0
	}
	if usoCPU > 100 {
		usoCPU = 100
	}

	// 4. Calcula fatia proporcional de todos os processos ativos (sem filtrar, mantendo sempre o top 5 fixo)
	procs := make([]ProcessoCPU, 0, len(temposAtuais))
	for pid, tempoAtual := range temposAtuais {
		tempoAnterior, existe := ultimosProcs[pid]
		var deltaProcesso float64
		if existe && tempoAtual >= tempoAnterior {
			deltaProcesso = tempoAtual - tempoAnterior
		}

		var pctNormalizado float64
		if deltaGlobalProcessos > 0 && deltaProcesso > 0 {
			fatia := (deltaProcesso / deltaGlobalProcessos) * 100.0
			pctNormalizado = (fatia * usoCPU) / 100.0
		}

		procs = append(procs, ProcessoCPU{
			PID:  pid,
			Nome: nomesAtuais[pid],
			CPU:  float64(int(pctNormalizado*100+0.5)) / 100.0,
		})
	}

	ultimoTotalCPU = total
	ultimoIdleCPU = idle
	ultimosProcs = temposAtuais

	sort.Slice(procs, func(i, j int) bool {
		if procs[i].CPU == procs[j].CPU {
			return procs[i].PID < procs[j].PID
		}
		return procs[i].CPU > procs[j].CPU
	})
	if len(procs) > 5 {
		procs = procs[:5]
	}

	l1, l5, l15 := lerLoadAverage()

	return MetricasCPU{
		UsoPercent: float64(int(usoCPU*10+0.5)) / 10.0,
		Info:       lerInfoCPU(),
		Load1:      l1,
		Load5:      l5,
		Load15:     l15,
		Processos:  procs,
	}
}

func lerEstatisticasCPU() (float64, float64) {
	arquivo, err := os.Open("/proc/stat")
	if err != nil {
		return 0, 0
	}
	defer arquivo.Close()

	scanner := bufio.NewScanner(arquivo)
	if scanner.Scan() {
		campos := strings.Fields(scanner.Text())
		if len(campos) > 5 && campos[0] == "cpu" {
			var idle, total float64
			for i := 1; i < len(campos); i++ {
				val, _ := strconv.ParseFloat(campos[i], 64)
				if i == 4 || i == 5 {
					idle += val
				}
				total += val
			}
			return idle, total
		}
	}
	return 0, 0
}

func lerInfoCPU() InfoCPU {
	arquivo, err := os.Open("/proc/cpuinfo")
	if err != nil {
		return InfoCPU{Modelo: "Processador Virtualizado", Clock: "N/A", Nucleos: 1, Threads: 1}
	}
	defer arquivo.Close()

	scanner := bufio.NewScanner(arquivo)
	var modelo, clockAtual string
	var nucleosFisicos, threads int

	for scanner.Scan() {
		linha := scanner.Text()
		if strings.HasPrefix(linha, "model name") && modelo == "" {
			partes := strings.SplitN(linha, ":", 2)
			if len(partes) == 2 {
				modelo = strings.TrimSpace(partes[1])
			}
		}
		if strings.HasPrefix(linha, "cpu MHz") && clockAtual == "" {
			partes := strings.SplitN(linha, ":", 2)
			if len(partes) == 2 {
				valor, _ := strconv.ParseFloat(strings.TrimSpace(partes[1]), 64)
				if valor > 0 {
					clockAtual = strconv.FormatFloat(valor, 'f', 0, 64) + " MHz"
				}
			}
		}
		if strings.HasPrefix(linha, "cpu cores") && nucleosFisicos == 0 {
			partes := strings.SplitN(linha, ":", 2)
			if len(partes) == 2 {
				nucleosFisicos, _ = strconv.Atoi(strings.TrimSpace(partes[1]))
			}
		}
		if strings.HasPrefix(linha, "processor") {
			threads++
		}
	}

	if modelo == "" {
		modelo = "Processador Virtualizado"
	}
	if clockAtual == "" {
		clockAtual = "Virtualizado"
	}
	if threads == 0 {
		threads = 1
	}
	if nucleosFisicos == 0 {
		nucleosFisicos = threads
	}

	return InfoCPU{
		Modelo:  modelo,
		Clock:   clockAtual,
		Nucleos: nucleosFisicos,
		Threads: threads,
	}
}

func lerLoadAverage() (string, string, string) {
	dados, err := os.ReadFile("/proc/loadavg")
	if err != nil {
		return "0.00", "0.00", "0.00"
	}
	campos := strings.Fields(string(dados))
	if len(campos) < 3 {
		return "0.00", "0.00", "0.00"
	}
	return campos[0], campos[1], campos[2]
}

func responderJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}
