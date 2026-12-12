package memoria

import (
	"bufio"
	"encoding/json"
	"net/http"
	"os"
	"sort"
	"strconv"
	"strings"
	"time"

	"meu-painel/system"
)

type ProcessoMemoria struct {
	PID     string  `json:"pid"`
	Nome    string  `json:"nome"`
	RSSMB   float64 `json:"rss_mb"`
	Percent float64 `json:"percent"`
}

type MetricasMemoria struct {
	TotalMB      float64           `json:"total_mb"`
	UsadaMB      float64           `json:"usada_mb"`
	DisponivelMB float64           `json:"disponivel_mb"`
	CacheMB      float64           `json:"cache_mb"`
	UsoPercent   float64           `json:"uso_percent"`
	SwapTotalMB  float64           `json:"swap_total_mb"`
	SwapUsadaMB  float64           `json:"swap_usada_mb"`
	SwapPercent  float64           `json:"swap_percent"`
	Processos    []ProcessoMemoria `json:"processos"`
}

// RegistrarRotas adiciona os endpoints nativos do card Memória ao roteador HTTP.
func RegistrarRotas(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/cards/memoria", handleMetricasMemoria)
}

func handleMetricasMemoria(w http.ResponseWriter, r *http.Request) {
	if cached, ok := system.CacheObter("card:memoria:metricas"); ok {
		responderJSON(w, http.StatusOK, cached)
		return
	}

	dados := coletarMetricasMemoria()
	system.CacheSalvar("card:memoria:metricas", dados, 2*time.Second)
	responderJSON(w, http.StatusOK, dados)
}

func coletarMetricasMemoria() MetricasMemoria {
	memInfo := lerMemInfo()

	totalKB := memInfo["MemTotal"]
	disponivelKB := memInfo["MemAvailable"]
	if disponivelKB == 0 {
		disponivelKB = memInfo["MemFree"] + memInfo["Buffers"] + memInfo["Cached"]
	}
	var usadaKB uint64
	if totalKB >= disponivelKB {
		usadaKB = totalKB - disponivelKB
	}
	cacheKB := memInfo["Buffers"] + memInfo["Cached"] + memInfo["SReclaimable"]

	swapTotalKB := memInfo["SwapTotal"]
	swapFreeKB := memInfo["SwapFree"]
	var swapUsadaKB uint64
	if swapTotalKB >= swapFreeKB {
		swapUsadaKB = swapTotalKB - swapFreeKB
	}

	var usoPct float64
	if totalKB > 0 {
		usoPct = (float64(usadaKB) / float64(totalKB)) * 100.0
	}

	var swapPct float64
	if swapTotalKB > 0 {
		swapPct = (float64(swapUsadaKB) / float64(swapTotalKB)) * 100.0
	}

	procs := listarTopProcessosMemoria(totalKB)

	return MetricasMemoria{
		TotalMB:      arredondar1(float64(totalKB) / 1024.0),
		UsadaMB:      arredondar1(float64(usadaKB) / 1024.0),
		DisponivelMB: arredondar1(float64(disponivelKB) / 1024.0),
		CacheMB:      arredondar1(float64(cacheKB) / 1024.0),
		UsoPercent:   arredondar1(usoPct),
		SwapTotalMB:  arredondar1(float64(swapTotalKB) / 1024.0),
		SwapUsadaMB:  arredondar1(float64(swapUsadaKB) / 1024.0),
		SwapPercent:  arredondar1(swapPct),
		Processos:    procs,
	}
}

func lerMemInfo() map[string]uint64 {
	mapa := make(map[string]uint64)
	arquivo, err := os.Open("/proc/meminfo")
	if err != nil {
		return mapa
	}
	defer arquivo.Close()

	scanner := bufio.NewScanner(arquivo)
	for scanner.Scan() {
		campos := strings.Fields(scanner.Text())
		if len(campos) < 2 {
			continue
		}
		chave := strings.TrimSuffix(campos[0], ":")
		valor, err := strconv.ParseUint(campos[1], 10, 64)
		if err == nil {
			mapa[chave] = valor
		}
	}
	return mapa
}

func listarTopProcessosMemoria(totalMemKB uint64) []ProcessoMemoria {
	dirs, err := os.ReadDir("/proc")
	if err != nil {
		return []ProcessoMemoria{}
	}

	lista := make([]ProcessoMemoria, 0, len(dirs))

	for _, dir := range dirs {
		if !dir.IsDir() {
			continue
		}
		pid := dir.Name()
		if _, err := strconv.Atoi(pid); err != nil {
			continue
		}

		dadosStatus, err := os.ReadFile("/proc/" + pid + "/status")
		if err != nil {
			continue
		}

		var nome string
		var rssKB uint64

		linhas := strings.Split(string(dadosStatus), "\n")
		for _, linha := range linhas {
			if strings.HasPrefix(linha, "Name:") {
				nome = strings.TrimSpace(strings.TrimPrefix(linha, "Name:"))
			} else if strings.HasPrefix(linha, "VmRSS:") {
				campos := strings.Fields(linha)
				if len(campos) >= 2 {
					rssKB, _ = strconv.ParseUint(campos[1], 10, 64)
				}
			}
			if nome != "" && rssKB > 0 {
				break
			}
		}

		if nome == "" {
			continue
		}

		var pct float64
		if totalMemKB > 0 {
			pct = (float64(rssKB) / float64(totalMemKB)) * 100.0
		}

		lista = append(lista, ProcessoMemoria{
			PID:     pid,
			Nome:    nome,
			RSSMB:   arredondar1(float64(rssKB) / 1024.0),
			Percent: arredondar1(pct),
		})
	}

	sort.Slice(lista, func(i, j int) bool {
		if lista[i].RSSMB == lista[j].RSSMB {
			return lista[i].PID < lista[j].PID
		}
		return lista[i].RSSMB > lista[j].RSSMB
	})

	if len(lista) > 5 {
		lista = lista[:5]
	}

	return lista
}

func arredondar1(v float64) float64 {
	return float64(int(v*10+0.5)) / 10.0
}

func responderJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}
