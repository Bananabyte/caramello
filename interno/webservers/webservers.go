package webservers

import (
	"os/exec"
	"strings"
)

type WebServerInfo struct {
	ID      string `json:"id"`
	Nome    string `json:"nome"`
	Status  string `json:"status"` // "ativo", "inativo", "erro"
	Detalhe string `json:"detalhe"`
}

type motorConfig struct {
	id       string
	nome     string
	binarios []string
	servicos []string
}

func ObterDados() []WebServerInfo {
	motores := []motorConfig{
		{
			id:       "nginx",
			nome:     "Nginx",
			binarios: []string{"nginx"},
			servicos: []string{"nginx"},
		},
		{
			id:       "apache",
			nome:     "Apache",
			binarios: []string{"httpd", "apache2"},
			servicos: []string{"httpd", "apache2"},
		},
		{
			id:       "openlitespeed",
			nome:     "OpenLiteSpeed",
			binarios: []string{"openlitespeed", "lshttpd"},
			servicos: []string{"lsws", "openlitespeed"},
		},
		{
			id:       "caddy",
			nome:     "Caddy",
			binarios: []string{"caddy"},
			servicos: []string{"caddy"},
		},
		{
			id:       "openresty",
			nome:     "OpenResty",
			binarios: []string{"openresty"},
			servicos: []string{"openresty"},
		},
		{
			id:       "lighttpd",
			nome:     "Lighttpd",
			binarios: []string{"lighttpd"},
			servicos: []string{"lighttpd"},
		},
	}

	var lista []WebServerInfo

	for _, m := range motores {
		binarioEncontrado := ""
		for _, b := range m.binarios {
			if _, err := exec.LookPath(b); err == nil {
				binarioEncontrado = b
				break
			}
		}
		if binarioEncontrado == "" {
			continue
		}

		status := verificarStatusServico(m.servicos, m.binarios)

		lista = append(lista, WebServerInfo{
			ID:      m.id,
			Nome:    m.nome,
			Status:  status,
			Detalhe: "binário: " + binarioEncontrado,
		})
	}

	return lista
}

func verificarStatusServico(servicos []string, binarios []string) string {
	for _, srv := range servicos {
		out, err := exec.Command("systemctl", "is-active", srv).Output()
		estado := strings.TrimSpace(string(out))
		if err == nil && estado == "active" {
			return "ativo"
		}
		if estado == "failed" {
			return "erro"
		}
	}

	// Fallback para containers ou sistemas sem systemd
	for _, bin := range binarios {
		if err := exec.Command("pgrep", "-x", bin).Run(); err == nil {
			return "ativo"
		}
	}

	return "inativo"
}
