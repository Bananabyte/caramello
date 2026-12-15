package system

import (
	"fmt"
	"os"
	"strings"
	"sync"
	"time"
)

const (
	ArquivoAuditPrimario   = "/var/log/meu-painel-audit.log"
	ArquivoAuditSecundario = "meu-painel-audit.log"
)

var auditMutex sync.Mutex

func caminhoAuditAtivo() string {
	if _, err := os.Stat(ArquivoAuditPrimario); err == nil {
		return ArquivoAuditPrimario
	}
	if os.Geteuid() == 0 {
		return ArquivoAuditPrimario
	}
	return ArquivoAuditSecundario
}

// RegistrarAuditoria grava uma entrada imutável de auditoria com timestamp, IP, categoria e detalhes.
func RegistrarAuditoria(ip, categoria, acao, detalhes string) {
	auditMutex.Lock()
	defer auditMutex.Unlock()

	timestamp := time.Now().Format("2006-01-02 15:04:05")
	linha := fmt.Sprintf("[%s] IP=%s | CAT=%s | ACAO=%s | DETALHES=%s\n", timestamp, ip, categoria, acao, detalhes)

	f, err := os.OpenFile(ArquivoAuditPrimario, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0600)
	if err != nil {
		f, err = os.OpenFile(ArquivoAuditSecundario, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0600)
		if err != nil {
			return
		}
	}
	defer f.Close()

	_, _ = f.WriteString(linha)
}

// LerUltimasAuditorias retorna as últimas N linhas do log de auditoria em ordem mais recente primeiro.
func LerUltimasAuditorias(limite int) []string {
	auditMutex.Lock()
	defer auditMutex.Unlock()

	dados, err := os.ReadFile(caminhoAuditAtivo())
	if err != nil {
		return []string{}
	}

	linhasRaw := strings.Split(strings.TrimSpace(string(dados)), "\n")
	if len(linhasRaw) == 1 && linhasRaw[0] == "" {
		return []string{}
	}

	if limite <= 0 {
		limite = 100
	}
	inicio := 0
	if len(linhasRaw) > limite {
		inicio = len(linhasRaw) - limite
	}

	recorte := linhasRaw[inicio:]
	invertido := make([]string, 0, len(recorte))
	for i := len(recorte) - 1; i >= 0; i-- {
		if strings.TrimSpace(recorte[i]) != "" {
			invertido = append(invertido, recorte[i])
		}
	}
	return invertido
}
