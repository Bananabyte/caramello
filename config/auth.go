package config

import (
	"context"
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
)

type contextKey string

const ctxKeySessao contextKey = "sessao_painel"

type Sessao struct {
	Token           string
	CSRFToken       string
	Username        string
	Perfil          string // "admin", "operador", "leitor"
	IP              string
	ExpiraEm        time.Time
	UltimaAtividade time.Time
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

// AutenticarUsuario valida usuário e senha e retorna o registro do usuário se válido.
func AutenticarUsuario(username, senha string) (*UsuarioPainel, bool) {
	userNorm := strings.ToLower(strings.TrimSpace(username))
	if userNorm == "" {
		userNorm = "admin"
	}

	cfg := Obter()
	for _, u := range cfg.Usuarios {
		if u.Username == userNorm {
			if !u.Ativo || u.SenhaHash == "" {
				return nil, false
			}
			if err := bcrypt.CompareHashAndPassword([]byte(u.SenhaHash), []byte(senha)); err == nil {
				copia := u
				return &copia, true
			}
			return nil, false
		}
	}
	return nil, false
}

// VerificarSenhaUsuario valida apenas a senha de um usuário específico (para troca de senha).
func VerificarSenhaUsuario(username, senha string) bool {
	_, ok := AutenticarUsuario(username, senha)
	return ok
}

func CriarSessao(usuario *UsuarioPainel, ip string) (*Sessao, error) {
	token, err := gerarTokenSeguro(32)
	if err != nil {
		return nil, err
	}
	csrf, err := gerarTokenSeguro(32)
	if err != nil {
		return nil, err
	}

	agora := time.Now()
	s := &Sessao{
		Token:           token,
		CSRFToken:       csrf,
		Username:        usuario.Username,
		Perfil:          usuario.Perfil,
		IP:              ip,
		ExpiraEm:        agora.Add(DuracaoSessao),
		UltimaAtividade: agora,
	}

	authMutex.Lock()
	limparSessoesExpiradasSemLock()
	sessoes[token] = s
	delete(falhasIP, ip)
	authMutex.Unlock()

	return s, nil
}

func ObterSessao(r *http.Request) (*Sessao, bool) {
	if s, ok := r.Context().Value(ctxKeySessao).(*Sessao); ok && s != nil {
		return s, true
	}

	cookie, err := r.Cookie(NomeCookieSessao)
	if err != nil || cookie.Value == "" {
		return nil, false
	}

	cfg := Obter()
	inatividadeMax := time.Duration(cfg.Seguranca.ExpiracaoInatividadeM) * time.Minute
	if inatividadeMax <= 0 {
		inatividadeMax = 60 * time.Minute
	}

	authMutex.Lock()
	defer authMutex.Unlock()

	s, existe := sessoes[cookie.Value]
	if !existe {
		return nil, false
	}

	agora := time.Now()
	if agora.After(s.ExpiraEm) || agora.Sub(s.UltimaAtividade) > inatividadeMax {
		delete(sessoes, cookie.Value)
		return nil, false
	}

	// Confere se o usuário ainda existe e está ativo
	usuarioAtivo := false
	for _, u := range cfg.Usuarios {
		if u.Username == s.Username && u.Ativo {
			s.Perfil = u.Perfil
			usuarioAtivo = true
			break
		}
	}
	if !usuarioAtivo {
		delete(sessoes, cookie.Value)
		return nil, false
	}

	s.UltimaAtividade = agora
	return s, true
}

func EncerrarSessao(token string) {
	authMutex.Lock()
	delete(sessoes, token)
	authMutex.Unlock()
}

func EncerrarSessoesUsuario(username string) {
	authMutex.Lock()
	for token, s := range sessoes {
		if s.Username == username {
			delete(sessoes, token)
		}
	}
	authMutex.Unlock()
}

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

func RegistrarFalhaLogin(ip string) bool {
	cfg := Obter()
	maxTentativas := cfg.Seguranca.MaxTentativasIP
	if maxTentativas <= 0 {
		maxTentativas = 5
	}
	tempoBloq := time.Duration(cfg.Seguranca.TempoBloqueioMin) * time.Minute
	if tempoBloq <= 0 {
		tempoBloq = 15 * time.Minute
	}

	authMutex.Lock()
	defer authMutex.Unlock()

	reg, existe := falhasIP[ip]
	if !existe || (time.Now().After(reg.bloqueadoAte) && reg.tentativas >= maxTentativas) {
		reg = &registroFalha{}
		falhasIP[ip] = reg
	}

	reg.tentativas++
	if reg.tentativas >= maxTentativas {
		reg.bloqueadoAte = time.Now().Add(tempoBloq)
		return true
	}
	return false
}

func ListarIPsBloqueados() []map[string]any {
	authMutex.RLock()
	defer authMutex.RUnlock()

	agora := time.Now()
	lista := []map[string]any{}
	for ip, reg := range falhasIP {
		if agora.Before(reg.bloqueadoAte) {
			lista = append(lista, map[string]any{
				"ip":         ip,
				"tentativas": reg.tentativas,
				"restante":   time.Until(reg.bloqueadoAte).Round(time.Second).String(),
			})
		}
	}
	return lista
}

func DesbloquearIP(ip string) {
	authMutex.Lock()
	delete(falhasIP, strings.TrimSpace(ip))
	authMutex.Unlock()
}

func ExtrairIP(r *http.Request) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

func ipPermitido(ipStr string, lista []string) bool {
	if len(lista) == 0 {
		return true
	}
	ip := net.ParseIP(ipStr)
	if ip == nil {
		return false
	}
	if ip.IsLoopback() {
		return true
	}
	for _, regra := range lista {
		regra = strings.TrimSpace(regra)
		if regra == "" {
			continue
		}
		if strings.Contains(regra, "/") {
			if _, cidr, err := net.ParseCIDR(regra); err == nil && cidr.Contains(ip) {
				return true
			}
		} else if ipRegra := net.ParseIP(regra); ipRegra != nil && ipRegra.Equal(ip) {
			return true
		}
	}
	return false
}

func MiddlewareSeguranca(proximo http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none';")

		cfg := Obter()
		ip := ExtrairIP(r)

		// 0. Allowlist de IPs / Sub-redes
		if !ipPermitido(ip, cfg.Seguranca.IPsPermitidos) {
			responderJSONErro(w, http.StatusForbidden, "Acesso negado pela política de rede (IP não autorizado)")
			return
		}

		caminho := r.URL.Path

		// 1. Rotas públicas
		if caminho == "/login" ||
			caminho == "/api/auth/login" ||
			caminho == "/api/fleet/pair" ||
			caminho == "/ui/base.css" ||
			caminho == "/ui/reset.css" ||
			caminho == "/ui/login.css" ||
			caminho == "/ui/login.js" ||
			strings.HasPrefix(caminho, "/ui/fontawesome/") ||
			strings.HasPrefix(caminho, "/ui/img/") ||
			strings.HasPrefix(caminho, "/ui/i18n/") {
			proximo.ServeHTTP(w, r)
			return
		}

		// 2. Validar sessão ativa
		sessao, autenticada := ObterSessao(r)
		if !autenticada {
			if strings.HasPrefix(caminho, "/api/") {
				responderJSONErro(w, http.StatusUnauthorized, "Sessão expirada ou não autenticada")
				return
			}
			http.Redirect(w, r, "/login", http.StatusSeeOther)
			return
		}

		// 3. Validar CSRF em mutações
		if r.Method != http.MethodGet && r.Method != http.MethodHead && r.Method != http.MethodOptions {
			csrfHeader := r.Header.Get("X-CSRF-Token")
			if csrfHeader == "" || subtle.ConstantTimeCompare([]byte(csrfHeader), []byte(sessao.CSRFToken)) != 1 {
				responderJSONErro(w, http.StatusForbidden, "Token CSRF inválido ou ausente")
				return
			}
		}

		// 4. Controle de Permissões por Perfil (RBAC)
		if strings.HasPrefix(caminho, "/api/terminal") {
			if !cfg.Seguranca.TerminalHabilitado {
				responderJSONErro(w, http.StatusForbidden, "O Terminal Web está desativado nas políticas de segurança")
				return
			}
			if sessao.Perfil != "admin" {
				responderJSONErro(w, http.StatusForbidden, "Apenas administradores podem acessar o Terminal Web")
				return
			}
		}

		if strings.HasPrefix(caminho, "/api/usuarios") || strings.HasPrefix(caminho, "/api/seguranca") || strings.HasPrefix(caminho, "/api/auditoria") {
			if sessao.Perfil != "admin" {
				responderJSONErro(w, http.StatusForbidden, "Acesso restrito a administradores")
				return
			}
		}

		if (strings.HasPrefix(caminho, "/api/plugins") || caminho == "/api/config/layout") && r.Method != http.MethodGet {
			if sessao.Perfil != "admin" {
				responderJSONErro(w, http.StatusForbidden, "Apenas administradores podem alterar plugins ou layout")
				return
			}
		}

		if sessao.Perfil == "leitor" && r.Method != http.MethodGet &&
			caminho != "/api/auth/logout" && caminho != "/api/auth/senha" {
			responderJSONErro(w, http.StatusForbidden, "Perfil Somente Leitura: ação não permitida")
			return
		}

		ctx := context.WithValue(r.Context(), ctxKeySessao, sessao)
		proximo.ServeHTTP(w, r.WithContext(ctx))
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
