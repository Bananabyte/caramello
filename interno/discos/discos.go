package discos

import (
	"bufio"
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"
)

type DiscoInfo struct {
	ID         string  `json:"id"`
	Modelo     string  `json:"modelo"`
	Tamanho    string  `json:"tamanho"`
	Tipo       string  `json:"tipo"`
	UsoPct     float64 `json:"uso_pct"`
	LeituraMBS float64 `json:"leitura_mbs"`
	EscritaMBS float64 `json:"escrita_mbs"`
}

type amostraIO struct {
	setoresLidos    uint64
	setoresEscritos uint64
	instante        time.Time
}

var (
	mu            sync.Mutex
	ultimaAmostra = make(map[string]amostraIO)
)

func ObterDados() []DiscoInfo {
	mu.Lock()
	defer mu.Unlock()

	var lista []DiscoInfo
	agora := time.Now()

	entradas, err := os.ReadDir("/sys/block")
	if err != nil {
		return lista
	}

	montagens := lerPontosMontagem()
	statsIO := lerDiskStats()

	for _, entrada := range entradas {
		nome := entrada.Name()

		// Ignora dispositivos virtuais de loop, ram, zram, device-mapper e drives ópticos (sr/fd)
		if strings.HasPrefix(nome, "loop") || strings.HasPrefix(nome, "ram") ||
			strings.HasPrefix(nome, "zram") || strings.HasPrefix(nome, "dm-") ||
			strings.HasPrefix(nome, "sr") || strings.HasPrefix(nome, "fd") {
			continue
		}

		sysPath := filepath.Join("/sys/block", nome)

		// Tamanho total (setores de 512 bytes)
		setores := lerUint64Arquivo(filepath.Join(sysPath, "size"))
		if setores == 0 {
			continue
		}
		bytesTotais := setores * 512
		tamanhoFormatado := formatarTamanho(bytesTotais)

		// Vendor e Modelo
		vendor := strings.TrimSpace(lerTextoArquivo(filepath.Join(sysPath, "device/vendor")))
		model := strings.TrimSpace(lerTextoArquivo(filepath.Join(sysPath, "device/model")))
		modeloCompleto := strings.TrimSpace(vendor + " " + model)
		if modeloCompleto == "" {
			modeloCompleto = "Disco Genérico"
		}

		// Tipo (NVMe, SSD, HDD ou Virtual)
		tipo := detectarTipo(nome, sysPath, modeloCompleto)

		// Percentual de uso somando todas as partições montadas deste disco
		usoPct := calcularUsoDisco(nome, montagens)

		// Throughput Leitura e Escrita (MB/s) via /proc/diskstats
		var leituraMBS, escritaMBS float64
		if atual, ok := statsIO[nome]; ok {
			if anterior, existe := ultimaAmostra[nome]; existe {
				dt := agora.Sub(anterior.instante).Seconds()
				if dt > 0 {
					if atual.setoresLidos >= anterior.setoresLidos {
						bytesLidos := float64(atual.setoresLidos-anterior.setoresLidos) * 512
						leituraMBS = bytesLidos / (1024 * 1024) / dt
					}
					if atual.setoresEscritos >= anterior.setoresEscritos {
						bytesEscritos := float64(atual.setoresEscritos-anterior.setoresEscritos) * 512
						escritaMBS = bytesEscritos / (1024 * 1024) / dt
					}
				}
			}
			ultimaAmostra[nome] = amostraIO{
				setoresLidos:    atual.setoresLidos,
				setoresEscritos: atual.setoresEscritos,
				instante:        agora,
			}
		}

		lista = append(lista, DiscoInfo{
			ID:         nome,
			Modelo:     modeloCompleto,
			Tamanho:    tamanhoFormatado,
			Tipo:       tipo,
			UsoPct:     usoPct,
			LeituraMBS: leituraMBS,
			EscritaMBS: escritaMBS,
		})
	}

	return lista
}

func detectarTipo(nome, sysPath, modelo string) string {
	if strings.HasPrefix(nome, "nvme") {
		return "NVMe"
	}
	modeloLower := strings.ToLower(modelo)
	if strings.Contains(modeloLower, "vbox") || strings.Contains(modeloLower, "vmware") ||
		strings.Contains(modeloLower, "qemu") || strings.Contains(modeloLower, "virtio") {
		return "Virtual"
	}
	rotational := strings.TrimSpace(lerTextoArquivo(filepath.Join(sysPath, "queue/rotational")))
	if rotational == "0" {
		return "SSD"
	}
	if rotational == "1" {
		return "HDD"
	}
	return "Disco"
}

func lerPontosMontagem() map[string]string {
	// Mapa: dispositivo (ex: /dev/sda1) -> ponto de montagem (ex: /)
	resultado := make(map[string]string)
	arq, err := os.Open("/proc/mounts")
	if err != nil {
		return resultado
	}
	defer arq.Close()

	scanner := bufio.NewScanner(arq)
	for scanner.Scan() {
		campos := strings.Fields(scanner.Text())
		if len(campos) >= 2 && strings.HasPrefix(campos[0], "/dev/") {
			if _, jaExiste := resultado[campos[0]]; !jaExiste {
				resultado[campos[0]] = campos[1]
			}
		}
	}
	return resultado
}

func calcularUsoDisco(nomeDisco string, montagens map[string]string) float64 {
	var totalBytes, usadoBytes uint64
	prefixo := "/dev/" + nomeDisco

	for dev, ponto := range montagens {
		if dev == prefixo || strings.HasPrefix(dev, prefixo) {
			var stat syscall.Statfs_t
			if err := syscall.Statfs(ponto, &stat); err == nil && stat.Blocks > 0 {
				total := stat.Blocks * uint64(stat.Bsize)
				livre := stat.Bavail * uint64(stat.Bsize)
				totalBytes += total
				if total >= livre {
					usadoBytes += (total - livre)
				}
			}
		}
	}

	if totalBytes == 0 {
		return 0
	}
	return (float64(usadoBytes) / float64(totalBytes)) * 100
}

func lerDiskStats() map[string]amostraIO {
	resultado := make(map[string]amostraIO)
	arq, err := os.Open("/proc/diskstats")
	if err != nil {
		return resultado
	}
	defer arq.Close()

	scanner := bufio.NewScanner(arq)
	for scanner.Scan() {
		campos := strings.Fields(scanner.Text())
		// Campo 2 = nome do dispositivo, Campo 5 = setores lidos, Campo 9 = setores escritos
		if len(campos) >= 10 {
			nome := campos[2]
			lidos, _ := strconv.ParseUint(campos[5], 10, 64)
			escritos, _ := strconv.ParseUint(campos[9], 10, 64)
			resultado[nome] = amostraIO{
				setoresLidos:    lidos,
				setoresEscritos: escritos,
			}
		}
	}
	return resultado
}

func lerTextoArquivo(caminho string) string {
	b, err := os.ReadFile(caminho)
	if err != nil {
		return ""
	}
	return string(b)
}

func lerUint64Arquivo(caminho string) uint64 {
	txt := strings.TrimSpace(lerTextoArquivo(caminho))
	v, _ := strconv.ParseUint(txt, 10, 64)
	return v
}

func formatarTamanho(bytes uint64) string {
	const (
		GB = 1000 * 1000 * 1000
		TB = 1000 * GB
	)
	if bytes >= TB {
		return fmt.Sprintf("%.1f TB", float64(bytes)/float64(TB))
	}
	return fmt.Sprintf("%.0f GB", float64(bytes)/float64(GB))
}
