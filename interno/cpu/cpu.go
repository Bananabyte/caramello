package cpu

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

type InfoCPU struct {
	Modelo  string `json:"modelo"`
	Clock   string `json:"clock"`
	Nucleos int    `json:"nucleos"`
	Threads int    `json:"threads"`
}

type DadosCPU struct {
	Uso       float64    `json:"uso"`
	Info      InfoCPU    `json:"info"`
	Processos []Processo `json:"processos"`
}

var (
	mu             sync.Mutex
	ultimosProcs   = make(map[string]float64)
	ultimoTotalCPU float64
	ultimoIdleCPU  float64
	qtdThreads     float64
)

func ObterDados() DadosCPU {
	mu.Lock()
	defer mu.Unlock()

	if qtdThreads == 0 {
		qtdThreads = float64(lerQtdThreads())
		if qtdThreads == 0 {
			qtdThreads = 1
		}
	}

	// 1. Lê os processos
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
		if inicio == -1 || fim == -1 {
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

	// 2. Calcula delta de processos
	var deltaGlobalProcessos float64
	for pid, tempoAtual := range temposAtuais {
		if tempoAnterior, existe := ultimosProcs[pid]; existe {
			deltaGlobalProcessos += (tempoAtual - tempoAnterior)
		}
	}

	// 3. Calcula porcentagem dos processos
	var procs []Processo
	for pid, tempoAtual := range temposAtuais {
		tempoAnterior, existe := ultimosProcs[pid]
		if !existe {
			tempoAnterior = tempoAtual
		}

		deltaProcesso := tempoAtual - tempoAnterior
		var pct float64
		if deltaGlobalProcessos > 0 {
			pct = (deltaProcesso / deltaGlobalProcessos) * 100.0
		}

		procs = append(procs, Processo{Nome: nomesAtuais[pid], CPU: pct})
	}

	// 4. CPU Geral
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

	sort.Slice(procs, func(i, j int) bool { return procs[i].CPU > procs[j].CPU })
	if len(procs) > 5 {
		procs = procs[:5]
	}

	return DadosCPU{
		Uso:       cpuUso,
		Info:      lerInfoCPU(),
		Processos: procs,
	}
}

// --- Funções Auxiliares ---

func lerQtdThreads() int {
	arquivo, err := os.Open("/proc/cpuinfo")
	if err != nil {
		return 1
	}
	defer arquivo.Close()
	scanner := bufio.NewScanner(arquivo)
	count := 0
	for scanner.Scan() {
		if strings.HasPrefix(scanner.Text(), "processor") {
			count++
		}
	}
	if count == 0 {
		return 1
	}
	return count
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
		if len(campos) > 4 && campos[0] == "cpu" {
			var idle, total float64
			for i := 1; i < len(campos); i++ {
				val, _ := strconv.ParseFloat(campos[i], 64)
				if i == 4 {
					idle = val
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
		return InfoCPU{}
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
				clockAtual = strconv.FormatFloat(valor, 'f', 0, 64) + " MHz"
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
	if nucleosFisicos == 0 {
		nucleosFisicos = threads
	}
	return InfoCPU{Modelo: modelo, Clock: clockAtual, Nucleos: nucleosFisicos, Threads: threads}
}
