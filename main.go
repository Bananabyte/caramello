package main

import (
	"crypto/rand"
	"crypto/rsa"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"embed"
	"encoding/json"
	"encoding/pem"
	"io/fs"
	"log"
	"math/big"
	"net"
	"net/http"
	"os"
	"time"

	"golang.org/x/crypto/bcrypt"

	"meu-painel/interno/bancos"
	"meu-painel/interno/cpu"
	"meu-painel/interno/discos"
	"meu-painel/interno/firewall"
	"meu-painel/interno/logs"
	"meu-painel/interno/maquinas"
	"meu-painel/interno/memoria"
	"meu-painel/interno/rede"
	"meu-painel/interno/shares"
	"meu-painel/interno/sistema"
	"meu-painel/interno/terminal"
	"meu-painel/interno/usuarios"
	"meu-painel/interno/webservers"
)

//go:embed all:dist
var arquivosFrontend embed.FS

const (
	portaHTTP  = ":8080"
	portaHTTPS = ":8443"
	nomeCert   = "cert.pem"
	nomeKey    = "key.pem"
	arquivoCfg = "config.json"
)

type Config struct {
	SenhaHash string `json:"senha_hash"`
}

var configAtual Config

func carregarConfig() {
	if _, err := os.Stat(arquivoCfg); os.IsNotExist(err) {
		// Gera hash para a senha padrão "admin"
		hash, _ := bcrypt.GenerateFromPassword([]byte("admin"), bcrypt.DefaultCost)
		configAtual = Config{SenhaHash: string(hash)}
		salvarConfig()
		log.Println("Arquivo config.json criado com a senha padrão 'admin'.")
		return
	}

	dados, err := os.ReadFile(arquivoCfg)
	if err == nil {
		json.Unmarshal(dados, &configAtual)
	}
}

func salvarConfig() {
	dados, _ := json.MarshalIndent(configAtual, "", "  ")
	os.WriteFile(arquivoCfg, dados, 0600) // Permissão restrita
}

func sessionAuth(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		cookie, err := r.Cookie("session")
		if err != nil || cookie.Value != "logado" {
			http.Redirect(w, r, "/login", http.StatusSeeOther)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func gerarCertificado() error {
	if _, err := os.Stat(nomeCert); err == nil {
		if _, err := os.Stat(nomeKey); err == nil {
			return nil
		}
	}

	log.Println("Gerando certificado autoassinado...")
	priv, _ := rsa.GenerateKey(rand.Reader, 2048)
	notBefore := time.Now()
	notAfter := notBefore.Add(365 * 24 * time.Hour)
	serialNumber, _ := rand.Int(rand.Reader, new(big.Int).Lsh(big.NewInt(1), 128))

	template := x509.Certificate{
		SerialNumber: serialNumber,
		Subject:      pkix.Name{Organization: []string{"Meu Painel"}, CommonName: "localhost"},
		NotBefore:    notBefore,
		NotAfter:     notAfter,
		KeyUsage:     x509.KeyUsageKeyEncipherment | x509.KeyUsageDigitalSignature,
		ExtKeyUsage:  []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth},
		BasicConstraintsValid: true,
	}
	template.IPAddresses = append(template.IPAddresses, net.ParseIP("127.0.0.1"))
	template.IPAddresses = append(template.IPAddresses, net.ParseIP("192.168.1.9"))

	derBytes, _ := x509.CreateCertificate(rand.Reader, &template, &template, &priv.PublicKey, priv)
	certOut, _ := os.Create(nomeCert)
	pem.Encode(certOut, &pem.Block{Type: "CERTIFICATE", Bytes: derBytes})
	certOut.Close()

	keyOut, _ := os.OpenFile(nomeKey, os.O_WRONLY|os.O_CREATE|os.O_TRUNC, 0600)
	pem.Encode(keyOut, &pem.Block{Type: "RSA PRIVATE KEY", Bytes: x509.MarshalPKCS1PrivateKey(priv)})
	keyOut.Close()

	return nil
}

func main() {
	dist, _ := fs.Sub(arquivosFrontend, "dist")
	gerarCertificado()
	carregarConfig()

	mux := http.NewServeMux()

	// --- ROTAS DE LOGIN ---
	mux.HandleFunc("/login", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			senha := r.FormValue("senha")
			err := bcrypt.CompareHashAndPassword([]byte(configAtual.SenhaHash), []byte(senha))
			
			if err == nil {
				http.SetCookie(w, &http.Cookie{
					Name:     "session",
					Value:    "logado",
					Path:     "/",
					HttpOnly: true,
					Secure:   true,
					Expires:  time.Now().Add(24 * time.Hour),
				})
				http.Redirect(w, r, "/", http.StatusSeeOther)
				return
			}
			http.Error(w, "Senha incorreta", http.StatusUnauthorized)
			return
		}
		w.Header().Set("Content-Type", "text/html")
		w.Write([]byte(`
			<!DOCTYPE html>
			<html>
			<head><title>Login - Meu Painel</title><style>body { background: #0b111a; color: #d1d8e0; font-family: sans-serif; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; } form { background: #15202e; padding: 20px; border-radius: 8px; border: 1px solid #2a3c50; } input { background: #1e2d3d; border: 1px solid #2a3c50; color: #fff; padding: 10px; margin-bottom: 10px; width: 100%; } button { background: #1abc9c; border: none; color: #fff; padding: 10px; width: 100%; cursor: pointer; border-radius: 4px; }</style></head>
			<body>
				<form method="POST">
					<h3>Meu Painel</h3>
					<input type="password" name="senha" placeholder="Senha de Acesso" required autofocus>
					<button type="submit">Entrar</button>
				</form>
			</body>
			</html>
		`))
	})

	mux.HandleFunc("/logout", func(w http.ResponseWriter, r *http.Request) {
		http.SetCookie(w, &http.Cookie{
			Name:     "session",
			Value:    "",
			Path:     "/",
			HttpOnly: true,
			Secure:   true,
			MaxAge:   -1,
		})
		http.Redirect(w, r, "/login", http.StatusSeeOther)
	})

	// --- ROTAS DE API ---
	apiMux := http.NewServeMux()
	apiMux.HandleFunc("/api/metricas", func(w http.ResponseWriter, r *http.Request) {
		resposta := map[string]interface{}{
			"cpu":        cpu.ObterDados(),
			"memoria":    memoria.ObterDados(),
			"sistema":    sistema.ObterDados(),
			"discos":     discos.ObterDados(),
			"shares":     shares.ObterDados(),
			"rede":       rede.ObterDados(),
			"maquinas":   maquinas.ObterDados(),
			"bancos":     bancos.ObterDados(),
			"webservers": webservers.ObterDados(),
			"firewall":   firewall.ObterDados(),
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(resposta)
	})

	// Rota para alterar a senha
	apiMux.HandleFunc("/api/config/senha", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, "Método não permitido", http.StatusMethodNotAllowed)
			return
		}

		var req struct {
			SenhaAtual string `json:"senha_atual"`
			NovaSenha  string `json:"nova_senha"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, "JSON inválido", http.StatusBadRequest)
			return
		}

		// Verifica a senha atual
		if err := bcrypt.CompareHashAndPassword([]byte(configAtual.SenhaHash), []byte(req.SenhaAtual)); err != nil {
			http.Error(w, "Senha atual incorreta", http.StatusUnauthorized)
			return
		}

		// Gera o novo hash
		novoHash, err := bcrypt.GenerateFromPassword([]byte(req.NovaSenha), bcrypt.DefaultCost)
		if err != nil {
			http.Error(w, "Erro ao processar nova senha", http.StatusInternalServerError)
			return
		}

		configAtual.SenhaHash = string(novoHash)
		salvarConfig()

		w.Write([]byte(`{"status":"ok"}`))
	})

	apiMux.HandleFunc("/api/terminal/exec", terminal.HandlerExecutar)
	apiMux.HandleFunc("/api/logs/stream", logs.HandlerSSE)
	apiMux.HandleFunc("/api/firewall/gerenciar", firewall.HandlerGerenciar)
	apiMux.HandleFunc("/api/shares/gerenciar", shares.HandlerGerenciar)
	apiMux.HandleFunc("/api/shares/browse", shares.HandlerBrowse)
	apiMux.HandleFunc("/api/shares/usuarios", shares.HandlerUsuarios)
	apiMux.HandleFunc("/api/shares/workgroup", shares.HandlerWorkgroup)
	apiMux.HandleFunc("/api/shares/nfs", shares.HandlerGerenciarNFS)
	apiMux.HandleFunc("/api/usuarios", usuarios.HandlerUsuarios)
	apiMux.HandleFunc("/api/grupos", usuarios.HandlerGrupos)
	apiMux.HandleFunc("/api/maquinas/escanear", maquinas.HandlerEscanear)
	apiMux.HandleFunc("/api/rede/gerenciar", rede.HandlerGerenciar)
	apiMux.HandleFunc("/api/bancos/gerenciar", bancos.HandlerGerenciar)

	mux.Handle("/api/", sessionAuth(apiMux))
	mux.Handle("/", sessionAuth(http.FileServer(http.FS(dist))))

	serverHTTPS := &http.Server{
		Addr:    portaHTTPS,
		Handler: mux,
		TLSConfig: &tls.Config{
			MinVersion: tls.VersionTLS12,
		},
	}

	go func() {
		http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
			host := r.Host
			if h, _, err := net.SplitHostPort(r.Host); err == nil {
				host = h
			}
			http.Redirect(w, r, "https://"+host+":8443"+r.URL.String(), http.StatusMovedPermanently)
		})
		log.Printf("Servidor HTTP rodando em %s (Redirecionando para HTTPS)", portaHTTP)
		if err := http.ListenAndServe(portaHTTP, nil); err != nil {
			log.Printf("Erro no servidor HTTP: %v", err)
		}
	}()

	log.Printf("Painel rodando em https://localhost%s", portaHTTPS)
	if err := serverHTTPS.ListenAndServeTLS(nomeCert, nomeKey); err != nil {
		log.Fatalf("Erro no servidor HTTPS: %v", err)
	}
}
