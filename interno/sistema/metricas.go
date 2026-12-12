package sistema

import (
	"bufio"
	"os"
	"sort"
	"strconv"
	"strings"
	"sync"
)

type Processo struct {
	Nome string  `json:"nome"`
	CPU  float64 `json:"cpu"`
}

type Metricas struct {
	CPU       float64    `json:"cpu"`
	Memoria   float64    `json:"memoria"`
	TotalRAM  float64    `json:"total_ram"`
	InfoCPU   InfoCPU    `json:"info_cpu"`
	Processos []Processo `json:"processos"`
}

type InfoCPU struct {
	Modelo  string `json:"modelo"`
	Clock   string `json:"clock"`
	Nucleos int    `json:"nucleos"`
	Threads int    `json:"threads"`
}

var (
	mu             sync.Mutex
	ultimosProcs   = make(map[string]float64)
	ultimoTotalCPU float64
	ultimoIdleCPU  float64
)

func ObterMetricas() (Metricas, error) {
	mu.Lock()
	defer mu.Unlock()

	// 1. Lê os processos primeiro
	dirs, _ := os.ReadDir("/proc")
	temposAtuais := make(map[string]float64)
	nomesAtuais := make(map[string]string)

	for _, dir := range dirs {
		if !dir.IsDir() { continue }
		pid := dir.Name()
		if _, err := strconv.Atoi(pid); err != nil { continue }

		dados, err := os.ReadFile("/proc/" + pid + "/stat")
		if err != nil { continue }
		linha := string(dados)

		inicio := strings.Index(linha, "(")
		fim := strings.LastIndex(linha, ")")
		if inicio == -1 || fim == -1 { continue }
		nome := linha[inicio+1 : fim]

		partes := strings.Fields(linha[fim+1:])
		if len(partes) < 13 { continue }

		utime, _ := strconv.ParseFloat(partes[11], 64)
		stime, _ := strconv.ParseFloat(partes[12], 64)
		temposAtuais[pid] = utime + stime
		nomesAtuais[pid] = nome
	}

	// 2. Calcula o delta de tempo desde a última leitura
	var deltaGlobalProcessos float64
	for pid, tempoAtual := range temposAtuais {
		if tempoAnterior, existe := ultimosProcs[pid]; existe {
			deltaGlobalProcessos += (tempoAtual - tempoAnterior)
		}
	}

	// 3. Calcula a porcentagem de cada processo
	var procs []Processo
	for pid, tempoAtual := range temposAtuais {
		tempoAnterior, existe := ultimosProcs[pid]
		if !existe { tempoAnterior = tempoAtual }
		
		deltaProcesso := tempoAtual - tempoAnterior
		var pct float64

		// A BASE É O TEMPO DE TODOS OS PROCESSOS, NÃO O RELÓGIO DO SISTEMA
		if deltaGlobalProcessos > 0 {
			pct = (deltaProcesso / deltaGlobalProcessos) * 100.0
		}

		procs = append(procs, Processo{Nome: nomesAtuais[pid], CPU: pct})
	}

	// 4. Lê a CPU geral (para o número grande do topo)
	idle, total := lerEstatisticasCPU()
	var cpuUso float64
	if ultimoTotalCPU > 0 {
		deltaTotal := total - ultimoTotalCPU
		deltaIdle := idle - ultimoIdleCPU
		if deltaTotal > 0 {
			cpuUso = 100.0 * (1.0 - (deltaIdle / deltaTotal))
		}
	}
	ultimoTotalCPU = total
	ultimoIdleCPU = idle

	ultimosProcs = temposAtuais

	// 5. Ordena e pega os 5 maiores
	sort.Slice(procs, func(i, j int) bool {
		return procs[i].CPU > procs[j].CPU
	})
	if len(procs) > 5 { procs = procs[:5] }

	mem, totalRAM := lerMemoria()
	info := lerInfoCPU()

	return Metricas{
		CPU:       cpuUso,
		Memoria:   mem,
		TotalRAM:  totalRAM,
		InfoCPU:   info,
		Processos: procs,
	}, nil
}

// --- Funções Auxiliares (Mantenha as que você já tem) ---
func lerEstatisticasCPU() (float64, float64) {
	arquivo, err := os.Open("/proc/stat")
	if err != nil { return 0, 0 }
	defer arquivo.Close()
	scanner := bufio.NewScanner(arquivo)
	if scanner.Scan() {
		campos := strings.Fields(scanner.Text())
		if len(campos) > 4 && campos[0] == "cpu" {
			var idle, total float64
			for i := 1; i < len(campos); i++ {
				val, _ := strconv.ParseFloat(campos[i], 64)
				if i == 4 { idle = val }
				total += val
			}
			return idle, total
		}
	}
	return 0, 0
}

func lerInfoCPU() InfoCPU {
	arquivo, err := os.Open("/proc/cpuinfo")
	if err != nil { return InfoCPU{} }
	defer arquivo.Close()
	scanner := bufio.NewScanner(arquivo)
	var modelo, clockAtual string
	var nucleosFisicos, threads int

	for scanner.Scan() {
		linha := scanner.Text()
		if strings.HasPrefix(linha, "model name") && modelo == "" {
			partes := strings.SplitN(linha, ":", 2)
			if len(partes) == 2 { modelo = strings.TrimSpace(partes[1]) }
		}
		if strings.HasPrefix(linha, "cpu MHz") && clockAtual == "" {
			partes := strings.SplitN(linha, ":", 2)
			if len(partes) == 2 {
				valor, _ := strconv.ParseFloat(strings.TrimSpace(partes[1]), 64)
				clockAtual = strconv.FormatFloat(valor, 'f', 0, 64) + " MHz"
			}
		}
		if strings.HasPrefix(linha, "cpu cores") && nucleosFisicos == 0 {
			partes := strings.SplitN(linha, ":", 2)
			if len(partes) == 2 { nucleosFisicos, _ = strconv.Atoi(strings.TrimSpace(partes[1])) }
		}
		if strings.HasPrefix(linha, "processor") { threads++ }
	}
	if nucleosFisicos == 0 { nucleosFisicos = threads }
	return InfoCPU{Modelo: modelo, Clock: clockAtual, Nucleos: nucleosFisicos, Threads: threads}
}

func lerMemoria() (float64, float64) {
	arquivo, err := os.Open("/proc/meminfo")
	if err != nil { return 0, 0 }
	defer arquivo.Close()
	scanner := bufio.NewScanner(arquivo)
	var total, disponivel float64
	for scanner.Scan() {
		linha := scanner.Text()
		if strings.HasPrefix(linha, "MemTotal:") {
			campos := strings.Fields(linha)
			if len(campos) >= 2 { total, _ = strconv.ParseFloat(campos[1], 64) }
		} else if strings.HasPrefix(linha, "MemAvailable:") {
			campos := strings.Fields(linha)
			if len(campos) >= 2 { disponivel, _ = strconv.ParseFloat(campos[1], 64) }
		}
	}
	if total == 0 { return 0, 0 }
	totalGB := total / 1024 / 1024
	usada := total - disponivel
	return (usada / total) * 100, totalGB
}
