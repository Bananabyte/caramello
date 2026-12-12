package config

import (
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"

	"golang.org/x/crypto/bcrypt"
)

const (
	NomeCookieSessao = "meu_painel_sessao"
	DuracaoSessao    = 12 * time.Hour
	MaxTentativasIP  = 5
	TempoBloqueioIP  = 5 * time.Minute
)

// Sessao representa uma sessão autenticada ativa
type Sessao struct {
	Token     string
	CSRFToken string
	IP        string
	ExpiraEm  time.Time
}

type registroFalha struct {
	tentativas   int
	bloqueadoAte time.Time
}

var (
	sessoes   = make(map[string]*Sessao)
	falhasIP  = make(map[string]*registroFalha)
	authMutex sync.RWMutex
)

// VerificarSenha valida a senha fornecida contra o hash bcrypt armazenado
func VerificarSenha(senha string) bool {
	cfg := Obter()
	if cfg.SenhaHash == "" {
		return false
	}
	err := bcrypt.CompareHashAndPassword([]byte(cfg.SenhaHash), []byte(senha))
	return err == nil
}

// CriarSessao gera uma nova sessão autenticada e seu respectivo token CSRF
func CriarSessao(ip string) (*Sessao, error) {
	token, err := gerarTokenSeguro(32)
	if err != nil {
		return nil, err
	}
	csrf, err := gerarTokenSeguro(32)
	if err != nil {
		return nil, err
	}

	s := &Sessao{
		Token:     token,
		CSRFToken: csrf,
		IP:        ip,
		ExpiraEm:  time.Now().Add(DuracaoSessao),
	}

	authMutex.Lock()
	limparSessoesExpiradasSemLock()
	sessoes[token] = s
	delete(falhasIP, ip)
	authMutex.Unlock()

	return s, nil
}

// ObterSessao retorna a sessão válida a partir do cookie da requisição
func ObterSessao(r *http.Request) (*Sessao, bool) {
	cookie, err := r.Cookie(NomeCookieSessao)
	if err != nil || cookie.Value == "" {
		return nil, false
	}

	authMutex.RLock()
	s, existe := sessoes[cookie.Value]
	authMutex.RUnlock()

	if !existe || time.Now().After(s.ExpiraEm) {
		if existe {
			EncerrarSessao(cookie.Value)
		}
		return nil, false
	}

	return s, true
}

// EncerrarSessao remove uma sessão ativa
func EncerrarSessao(token string) {
	authMutex.Lock()
	delete(sessoes, token)
	authMutex.Unlock()
}

// IPBloqueado verifica se o IP atingiu o limite de tentativas falhas
func IPBloqueado(ip string) (bool, time.Duration) {
	authMutex.RLock()
	reg, existe := falhasIP[ip]
	authMutex.RUnlock()

	if !existe {
		return false, 0
	}

	if time.Now().Before(reg.bloqueadoAte) {
		return true, time.Until(reg.bloqueadoAte).Round(time.Second)
	}

	return false, 0
}

// RegistrarFalhaLogin incrementa o contador de erros de login por IP
func RegistrarFalhaLogin(ip string) {
	authMutex.Lock()
	defer authMutex.Unlock()

	reg, existe := falhasIP[ip]
	if !existe || time.Now().After(reg.bloqueadoAte) && reg.tentativas >= MaxTentativasIP {
		reg = &registroFalha{}
		falhasIP[ip] = reg
	}

	reg.tentativas++
	if reg.tentativas >= MaxTentativasIP {
		reg.bloqueadoAte = time.Now().Add(TempoBloqueioIP)
	}
}

// ExtrairIP retorna o endereço IP limpo do cliente
func ExtrairIP(r *http.Request) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

// MiddlewareSeguranca aplica cabeçalhos OWASP, valida autenticação e checa CSRF em mutações
func MiddlewareSeguranca(proximo http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// 1. Cabeçalhos de blindagem HTTP (CSP, Anti-Clickjacking, Nosniff)
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none';")

		caminho := r.URL.Path

		// 2. Rotas públicas permitidas sem autenticação
		if caminho == "/login" ||
			caminho == "/api/auth/login" ||
			caminho == "/ui/reset.css" ||
			caminho == "/ui/login.css" ||
			caminho == "/ui/login.js" ||
			strings.HasPrefix(caminho, "/ui/fontawesome/") {
			proximo.ServeHTTP(w, r)
			return
		}

		// 3. Validar sessão ativa
		sessao, autenticada := ObterSessao(r)
		if !autenticada {
			if strings.HasPrefix(caminho, "/api/") {
				responderJSONErro(w, http.StatusUnauthorized, "Sessão expirada ou não autenticada")
				return
			}
			http.Redirect(w, r, "/login", http.StatusSeeOther)
			return
		}

		// 4. Validar token CSRF em requisições que alteram estado (POST, PUT, DELETE, PATCH)
		if r.Method != http.MethodGet && r.Method != http.MethodHead && r.Method != http.MethodOptions {
			csrfHeader := r.Header.Get("X-CSRF-Token")
			if csrfHeader == "" || subtle.ConstantTimeCompare([]byte(csrfHeader), []byte(sessao.CSRFToken)) != 1 {
				responderJSONErro(w, http.StatusForbidden, "Token CSRF inválido ou ausente")
				return
			}
		}

		proximo.ServeHTTP(w, r)
	})
}

func responderJSONErro(w http.ResponseWriter, status int, mensagem string) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]any{
		"ok":   false,
		"erro": mensagem,
	})
}

func gerarTokenSeguro(bytesLen int) (string, error) {
	b := make([]byte, bytesLen)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

func limparSessoesExpiradasSemLock() {
	agora := time.Now()
	for token, s := range sessoes {
		if agora.After(s.ExpiraEm) {
			delete(sessoes, token)
		}
	}
}
