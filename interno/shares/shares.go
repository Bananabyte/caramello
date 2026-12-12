package shares

import (
	"bufio"
	"encoding/json"
	"net/http"
	"os"
	"os/exec"
	"strings"
	"sync"
	"time"
)

type Item struct {
	Nome      string   `json:"nome"`
	Path      string   `json:"path"`
	Descricao string   `json:"descricao"`
	Permissao string   `json:"permissao"`
	Usuarios  []string `json:"usuarios"` // Usuários e Grupos permitidos (@grupo)
}

type InfoProtocolo struct {
	Instalado bool   `json:"instalado"`
	Status    string `json:"status"`
	Itens     []Item `json:"itens"`
}

type DadosShares struct {
	Samba InfoProtocolo `json:"samba"`
	NFS   InfoProtocolo `json:"nfs"`
}

type cacheItem struct {
	dados  DadosShares
	expira time.Time
}

var (
	mu    sync.Mutex
	cache *cacheItem
	ttl   = 30 * time.Second
)

func ObterDados() DadosShares {
	mu.Lock()
	if cache != nil && time.Now().Before(cache.expira) {
		d := cache.dados
		mu.Unlock()
		return d
	}
	mu.Unlock()

	d := DadosShares{
		Samba: coletarSamba(),
		NFS:   coletarNFS(),
	}

	mu.Lock()
	cache = &cacheItem{dados: d, expira: time.Now().Add(ttl)}
	mu.Unlock()

	return d
}

func coletarSamba() InfoProtocolo {
	info := InfoProtocolo{Itens: []Item{}}
	binario := ""
	for _, b := range []string{"smbd", "nmbd"} {
		if _, err := exec.LookPath(b); err == nil {
			binario = b
			break
		}
	}
	if binario == "" {
		return info
	}

	info.Instalado = true
	info.Status = verificarStatus([]string{"smbd", "samba"}, []string{"smbd"})
	info.Itens = lerSharesSamba()
	return info
}

func lerSharesSamba() []Item {
	shares := []Item{}
	arq, err := os.Open("/etc/samba/smb.conf")
	if err != nil {
		return shares
	}
	defer arq.Close()

	var nomeAtual, pathAtual, descricaoAtual, permissaoAtual string
	var usuariosAtuais []string

	salvar := func() {
		if nomeAtual != "" {
			shares = append(shares, Item{
				Nome: nomeAtual, Path: pathAtual, Descricao: descricaoAtual, 
				Permissao: permissaoAtual, Usuarios: usuariosAtuais,
			})
		}
		nomeAtual, pathAtual, descricaoAtual, permissaoAtual = "", "", "", ""
		usuariosAtuais = []string{}
	}

	scanner := bufio.NewScanner(arq)
	for scanner.Scan() {
		linha := strings.TrimSpace(scanner.Text())
		if linha == "" || strings.HasPrefix(linha, "#") || strings.HasPrefix(linha, ";") {
			continue
		}
		if strings.HasPrefix(linha, "[") && strings.HasSuffix(linha, "]") {
			salvar()
			nome := strings.TrimSpace(linha[1 : len(linha)-1])
			if nome != "" && strings.ToLower(nome) != "global" && strings.ToLower(nome) != "homes" && strings.ToLower(nome) != "printers" {
				nomeAtual = nome
			}
			continue
		}
		partes := strings.SplitN(linha, "=", 2)
		if len(partes) == 2 && nomeAtual != "" {
			chave := strings.ToLower(strings.TrimSpace(partes[0]))
			valor := strings.TrimSpace(partes[1])
			if chave == "path" { pathAtual = valor }
			if chave == "comment" { descricaoAtual = valor }
			if chave == "read only" {
				if valor == "yes" { permissaoAtual = "ro" } else { permissaoAtual = "rw" }
			}
			if chave == "valid users" {
				partesUsuarios := strings.Split(valor, ",")
				for _, u := range partesUsuarios {
					u = strings.TrimSpace(u)
					if u != "" {
						usuariosAtuais = append(usuariosAtuais, u)
					}
				}
			}
		}
	}
	salvar()
	return shares
}

func coletarNFS() InfoProtocolo {
	info := InfoProtocolo{Itens: []Item{}}
	binario := ""
	for _, b := range []string{"nfsd", "rpc.nfsd"} {
		if _, err := exec.LookPath(b); err == nil {
			binario = b
			break
		}
	}
	if binario == "" {
		out, err := exec.Command("systemctl", "list-unit-files", "nfs-server.service").Output()
		if err != nil || !strings.Contains(string(out), "nfs-server.service") {
			return info
		}
		binario = "nfs-server"
	}
	info.Instalado = true
	info.Status = verificarStatus([]string{"nfs-server", "nfs-kernel-server"}, []string{"nfsd", "rpc.nfsd"})
	
	exports := lerExportsNFSDetalhado()
	for _, e := range exports {
		info.Itens = append(info.Itens, Item{
			Nome: e.Path, Path: e.Path, Descricao: e.Host + " (" + e.Opcoes + ")", Permissao: "rw",
		})
	}
	return info
}

func verificarStatus(servicos []string, binarios []string) string {
	for _, srv := range servicos {
		out, err := exec.Command("systemctl", "is-active", srv).Output()
		estado := strings.TrimSpace(string(out))
		if err == nil && estado == "active" { return "ativo" }
		if estado == "failed" { return "erro" }
	}
	for _, bin := range binarios {
		if err := exec.Command("pgrep", "-x", bin).Run(); err == nil { return "ativo" }
	}
	return "inativo"
}

// ==========================================
// --- Gerenciamento (Ações) ---
// ==========================================

type ShareRequest struct {
	Acao       string   `json:"acao"`
	NomeAntigo string   `json:"nome_antigo"`
	Nome       string   `json:"nome"`
	Caminho    string   `json:"caminho"`
	Descricao  string   `json:"descricao"`
	Permissao  string   `json:"permissao"`
	Usuarios   []string `json:"usuarios"`
	Ativo      bool     `json:"ativo"`
}

func HandlerGerenciar(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Método não permitido", http.StatusMethodNotAllowed)
		return
	}

	var req ShareRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "JSON inválido", http.StatusBadRequest)
		return
	}

	var err error
	switch req.Acao {
	case "adicionar":
		err = adicionarShare(req.Nome, req.Caminho, req.Descricao, req.Permissao, req.Usuarios)
	case "remover":
		err = removerShare(req.Nome)
	case "editar":
		err = removerShare(req.NomeAntigo)
		if err == nil { err = adicionarShare(req.Nome, req.Caminho, req.Descricao, req.Permissao, req.Usuarios) }
	case "servico":
		err = controlarServicoSamba(req.Ativo)
	default:
		http.Error(w, "Ação inválida", http.StatusBadRequest)
		return
	}

	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	invalidarCache()
	w.Write([]byte(`{"status":"ok"}`))
}

func controlarServicoSamba(ativar bool) error {
	acao := "start"
	if !ativar { acao = "stop" }
	if err := exec.Command("systemctl", acao, "smbd").Run(); err != nil {
		return exec.Command("systemctl", acao, "samba").Run()
	}
	return nil
}

func adicionarShare(nome, caminho, descricao, permissao string, usuarios []string) error {
	if _, err := os.Stat(caminho); os.IsNotExist(err) {
		if err := os.MkdirAll(caminho, 0777); err != nil { return err }
	}
	if err := os.Chmod(caminho, 0777); err != nil { return err }

	f, err := os.OpenFile("/etc/samba/smb.conf", os.O_APPEND|os.O_WRONLY, 0644)
	if err != nil { return err }
	defer f.Close()

	readOnly := "yes"
	if permissao == "rw" { readOnly = "no" }

	bloco := "\n[" + nome + "]\n"
	bloco += "   path = " + caminho + "\n"
	if descricao != "" { bloco += "   comment = " + descricao + "\n" }
	bloco += "   browseable = yes\n"
	bloco += "   read only = " + readOnly + "\n"
	bloco += "   guest ok = no\n"
	
	// Se o frontend mandou usuários/grupos, usa eles. Senão, cai no fallback antigo.
	if len(usuarios) > 0 {
		bloco += "   valid users = " + strings.Join(usuarios, ", ") + "\n"
	} else {
		bloco += "   valid users = @sambashare\n"
	}

	if _, err := f.WriteString(bloco); err != nil { return err }
	exec.Command("systemctl", "reload", "smbd").Run()
	return nil
}

func removerShare(nome string) error {
	conteudo, err := os.ReadFile("/etc/samba/smb.conf")
	if err != nil { return err }
	linhas := strings.Split(string(conteudo), "\n")
	var novasLinhas []string
	pular := false
	for _, linha := range linhas {
		if strings.TrimSpace(linha) == "["+nome+"]" { pular = true; continue }
		if pular {
			if strings.TrimSpace(linha) == "" || (strings.HasPrefix(strings.TrimSpace(linha), "[") && strings.HasSuffix(strings.TrimSpace(linha), "]")) {
				pular = false
				if strings.TrimSpace(linha) != "" { novasLinhas = append(novasLinhas, linha) }
			}
			continue
		}
		novasLinhas = append(novasLinhas, linha)
	}
	if err := os.WriteFile("/etc/samba/smb.conf", []byte(strings.Join(novasLinhas, "\n")), 0644); err != nil { return err }
	exec.Command("systemctl", "reload", "smbd").Run()
	return nil
}

func invalidarCache() {
	mu.Lock()
	cache = nil
	mu.Unlock()
}

// ==========================================
// --- Workgroup (Configuração Global) ---
// ==========================================
func obterWorkgroup() string {
	arq, err := os.Open("/etc/samba/smb.conf")
	if err != nil { return "WORKGROUP" }
	defer arq.Close()
	emGlobal := false
	scanner := bufio.NewScanner(arq)
	for scanner.Scan() {
		linha := strings.TrimSpace(scanner.Text())
		if linha == "" || strings.HasPrefix(linha, "#") || strings.HasPrefix(linha, ";") { continue }
		if strings.HasPrefix(linha, "[") && strings.HasSuffix(linha, "]") {
			nome := strings.ToLower(strings.TrimSpace(linha[1 : len(linha)-1]))
			emGlobal = nome == "global"
			continue
		}
		if emGlobal {
			partes := strings.SplitN(linha, "=", 2)
			if len(partes) == 2 {
				chave := strings.ToLower(strings.TrimSpace(partes[0]))
				valor := strings.TrimSpace(partes[1])
				if chave == "workgroup" { return valor }
			}
		}
	}
	return "WORKGROUP"
}

func alterarWorkgroup(novo string) error {
	conteudo, err := os.ReadFile("/etc/samba/smb.conf")
	if err != nil { return err }
	linhas := strings.Split(string(conteudo), "\n")
	var novasLinhas []string
	emGlobal := false
	encontrouGlobal := false
	substituiu := false

	for i := 0; i < len(linhas); i++ {
		linha := linhas[i]
		trim := strings.TrimSpace(linha)
		if strings.HasPrefix(trim, "[") && strings.HasSuffix(trim, "]") {
			nome := strings.ToLower(strings.TrimSpace(trim[1 : len(trim)-1]))
			emGlobal = nome == "global"
			if emGlobal { encontrouGlobal = true }
			novasLinhas = append(novasLinhas, linha)
			continue
		}
		if emGlobal && !substituiu {
			partes := strings.SplitN(trim, "=", 2)
			if len(partes) == 2 && strings.ToLower(strings.TrimSpace(partes[0])) == "workgroup" {
				novasLinhas = append(novasLinhas, "   workgroup = "+novo)
				substituiu = true
				continue
			}
		}
		novasLinhas = append(novasLinhas, linha)
	}

	if !encontrouGlobal {
		novasLinhas = append([]string{"[global]", "   workgroup = " + novo, ""}, novasLinhas...)
	} else if !substituiu {
		final := []string{}
		inserido := false
		for _, l := range novasLinhas {
			final = append(final, l)
			if !inserido && strings.EqualFold(strings.TrimSpace(l), "[global]") {
				final = append(final, "   workgroup = "+novo)
				inserido = true
			}
		}
		novasLinhas = final
	}

	if err := os.WriteFile("/etc/samba/smb.conf", []byte(strings.Join(novasLinhas, "\n")), 0644); err != nil { return err }
	exec.Command("systemctl", "reload", "smbd").Run()
	return nil
}

func HandlerWorkgroup(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	switch r.Method {
	case http.MethodGet:
		json.NewEncoder(w).Encode(map[string]string{"workgroup": obterWorkgroup()})
		return
	case http.MethodPost:
		var req struct { Workgroup string `json:"workgroup"` }
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil { http.Error(w, "JSON inválido", http.StatusBadRequest); return }
		novo := strings.TrimSpace(req.Workgroup)
		if novo == "" || len(novo) > 15 {
			http.Error(w, "Workgroup inválido (1 a 15 caracteres)", http.StatusBadRequest)
			return
		}
		if err := alterarWorkgroup(novo); err != nil { http.Error(w, err.Error(), http.StatusInternalServerError); return }
		invalidarCache()
		w.Write([]byte(`{"status":"ok"}`))
	default:
		http.Error(w, "Método não permitido", http.StatusMethodNotAllowed)
	}
}