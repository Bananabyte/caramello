package system

import (
	"fmt"
	"os"
	"sync"
	"time"
)

const (
	ArquivoAuditPrimario   = "/var/log/meu-painel-audit.log"
	ArquivoAuditSecundario = "meu-painel-audit.log"
)

var auditMutex sync.Mutex

// RegistrarAuditoria grava uma entrada imutável de auditoria com timestamp, IP, categoria e detalhes.
func RegistrarAuditoria(ip, categoria, acao, detalhes string) {
	auditMutex.Lock()
	defer auditMutex.Unlock()

	timestamp := time.Now().Format("2006-01-02 15:04:05")
	linha := fmt.Sprintf("[%s] IP=%s | CAT=%s | ACAO=%s | DETALHES=%s\n", timestamp, ip, categoria, acao, detalhes)

	f, err := os.OpenFile(ArquivoAuditPrimario, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0600)
	if err != nil {
		// Fallback caso não esteja rodando como root durante desenvolvimento
		f, err = os.OpenFile(ArquivoAuditSecundario, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0600)
		if err != nil {
			return
		}
	}
	defer f.Close()

	_, _ = f.WriteString(linha)
}
