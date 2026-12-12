package system

import (
	"os/exec"
	"time"
)

// StatusDependencia informa se um binário/ferramenta existe no servidor e como instalá-lo.
type StatusDependencia struct {
	Comando        string `json:"comando"`
	PacoteDebian   string `json:"pacote_debian"`
	Instalado      bool   `json:"instalado"`
	Caminho        string `json:"caminho,omitempty"`
	ComandoInstall string `json:"comando_install"`
}

var mapaPacotesConhecidos = map[string]string{
	"arp-scan":     "arp-scan",
	"nmcli":        "network-manager",
	"ufw":          "ufw",
	"firewall-cmd": "firewalld",
	"smbd":         "samba",
	"pdbedit":      "samba-common-bin",
	"exportfs":     "nfs-kernel-server",
	"mysql":        "mariadb-client",
	"psql":         "postgresql-client",
	"lsblk":        "util-linux",
	"smartctl":     "smartmontools",
}

// VerificarDependencia checa se um comando específico está disponível no PATH do sistema.
func VerificarDependencia(comando string) StatusDependencia {
	chaveCache := "dep:" + comando
	if cached, ok := CacheObter(chaveCache); ok {
		return cached.(StatusDependencia)
	}

	pacote, existe := mapaPacotesConhecidos[comando]
	if !existe {
		pacote = comando
	}

	caminho, err := exec.LookPath(comando)
	status := StatusDependencia{
		Comando:        comando,
		PacoteDebian:   pacote,
		Instalado:      err == nil,
		Caminho:        caminho,
		ComandoInstall: "apt update && apt install -y " + pacote,
	}

	CacheSalvar(chaveCache, status, 60*time.Second)
	return status
}

// VerificarListaDependencias avalia um conjunto de comandos de uma só vez.
func VerificarListaDependencias(comandos []string) map[string]StatusDependencia {
	resultado := make(map[string]StatusDependencia, len(comandos))
	for _, cmd := range comandos {
		resultado[cmd] = VerificarDependencia(cmd)
	}
	return resultado
}
