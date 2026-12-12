package firewall

import (
	"os/exec"
	"strings"
	"sync"
	"time"
)

type RegraFirewall struct {
	Porta     string `json:"porta"`
	Acao      string `json:"acao"`      // "allow" ou "deny"
	Protocolo string `json:"protocolo"` // "tcp", "udp" ou "any"
	Origem    string `json:"origem"`    // ex: "192.168.1.0/24" ou "" (Qualquer)
	Nivel     string `json:"nivel"`     // "aberto", "local", "especifico", "bloqueado"
	Direcao   string `json:"direcao"`   // "in" ou "out"
}

type DadosFirewall struct {
	Status      string          `json:"status"`
	Backend     string          `json:"backend"`
	Zona        string          `json:"zona"`
	Servicos    []string        `json:"servicos"`
	Portas      []string        `json:"portas"`
	Regras      []RegraFirewall `json:"regras"`
	TotalRegras int             `json:"total_regras"`
	Detalhe     string          `json:"detalhe"`
}

type cacheItem struct {
	dados  DadosFirewall
	expira time.Time
}

var (
	mu    sync.Mutex
	cache *cacheItem
	ttl   = 30 * time.Second
)

func ObterDados() DadosFirewall {
	mu.Lock()
	if cache != nil && time.Now().Before(cache.expira) {
		d := cache.dados
		mu.Unlock()
		return d
	}
	mu.Unlock()

	d := coletar()

	mu.Lock()
	cache = &cacheItem{dados: d, expira: time.Now().Add(ttl)}
	mu.Unlock()

	return d
}

func coletar() DadosFirewall {
	if d, ok := lerFirewalld(); ok {
		return d
	}
	if d, ok := lerUFW(); ok {
		return d
	}
	return DadosFirewall{
		Status:  "inativo",
		Backend: "",
		Detalhe: "Nenhum firewall ativo detectado",
		Regras:  []RegraFirewall{},
	}
}

// --- firewalld ---

func lerFirewalld() (DadosFirewall, bool) {
	if _, err := exec.LookPath("firewall-cmd"); err != nil {
		return DadosFirewall{}, false
	}

	out, err := exec.Command("firewall-cmd", "--state").Output()
	if err != nil || strings.TrimSpace(string(out)) != "running" {
		return DadosFirewall{}, false
	}

	d := DadosFirewall{
		Status:  "ativo",
		Backend: "firewalld",
		Regras:  []RegraFirewall{},
	}

	if zona, err := exec.Command("firewall-cmd", "--get-default-zone").Output(); err == nil {
		d.Zona = strings.TrimSpace(string(zona))
	}

	if out, err := exec.Command("firewall-cmd", "--list-services").Output(); err == nil {
		d.Servicos = filtrarVazios(strings.Fields(string(out)))
	}

	if out, err := exec.Command("firewall-cmd", "--list-ports").Output(); err == nil {
		d.Portas = filtrarVazios(strings.Fields(string(out)))
	}

	for _, p := range d.Portas {
		partes := strings.Split(p, "/")
		porta := partes[0]
		protocolo := "tcp"
		if len(partes) > 1 {
			protocolo = partes[1]
		}
		d.Regras = append(d.Regras, RegraFirewall{
			Porta:     porta,
			Acao:      "allow",
			Protocolo: protocolo,
			Origem:    "",
			Nivel:     "aberto",
			Direcao:   "in",
		})
	}

	d.TotalRegras = len(d.Servicos) + len(d.Portas)
	return d, true
}

// --- ufw ---

func lerUFW() (DadosFirewall, bool) {
	if _, err := exec.LookPath("ufw"); err != nil {
		return DadosFirewall{}, false
	}

	out, err := exec.Command("ufw", "status").Output()
	if err != nil {
		return DadosFirewall{}, false
	}

	texto := string(out)
	if !strings.Contains(texto, "Status: active") {
		return DadosFirewall{}, false
	}

	d := DadosFirewall{
		Status:  "ativo",
		Backend: "ufw",
		Regras:  []RegraFirewall{},
	}

	linhas := strings.Split(texto, "\n")
	iniciouRegras := false
	for _, linha := range linhas {
		linha = strings.TrimSpace(linha)
		if linha == "" {
			continue
		}
		if strings.HasPrefix(linha, "To") && strings.Contains(linha, "Action") {
			iniciouRegras = true
			continue
		}
		if strings.HasPrefix(linha, "--") {
			continue
		}
		if !iniciouRegras {
			continue
		}

		campos := strings.Fields(linha)
		if len(campos) < 3 {
			continue
		}

		portaPro := campos[0]
		acao := strings.ToLower(campos[1])
		origem := campos[2]

		// Lida com regras de SAÍDA (ex: "DENY OUT")
		direcao := "in"
		if strings.Contains(acao, "out") {
			direcao = "out"
			acao = strings.Replace(acao, "out", "", -1)
			acao = strings.TrimSpace(acao)
		}

		if origem == "Anywhere" {
			origem = ""
		} else if strings.Contains(origem, "(v6)") {
			origem = strings.Replace(origem, "(v6)", "", -1)
			origem = strings.TrimSpace(origem)
		}

		if acao != "allow" && acao != "deny" {
			continue
		}

		porta := portaPro
		protocolo := "any"
		if strings.Contains(portaPro, "/") {
			partes := strings.Split(portaPro, "/")
			porta = partes[0]
			protocolo = partes[1]
		}

		nivel := "aberto"
		if acao == "deny" {
			nivel = "bloqueado"
		} else if origem != "" {
			if strings.HasSuffix(origem, "/24") || strings.HasSuffix(origem, "/16") || strings.HasSuffix(origem, "/8") {
				nivel = "local"
			} else {
				nivel = "especifico"
			}
		}

		d.Regras = append(d.Regras, RegraFirewall{
			Porta:     porta,
			Acao:      acao,
			Protocolo: protocolo,
			Origem:    origem,
			Nivel:     nivel,
			Direcao:   direcao,
		})
		d.Portas = append(d.Portas, portaPro)
	}

	d.TotalRegras = len(d.Regras)
	return d, true
}

func filtrarVazios(in []string) []string {
	var out []string
	for _, s := range in {
		s = strings.TrimSpace(s)
		if s != "" {
			out = append(out, s)
		}
	}
	return out
}