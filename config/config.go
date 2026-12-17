package config

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"os"
	"regexp"
	"strings"
	"sync"

	"golang.org/x/crypto/bcrypt"
)

const ArquivoConfig = "config.json"

type LayoutDashboard struct {
	Metricas []string `json:"metricas"`
	Infra    []string `json:"infra"`
	Ocultos  []string `json:"ocultos"`
}

type UsuarioPainel struct {
	Username  string `json:"username"`
	SenhaHash string `json:"senha_hash"`
	Perfil    string `json:"perfil"` // "admin", "operador", "leitor"
	Ativo     bool   `json:"ativo"`
}

type PoliticasSeguranca struct {
	MaxTentativasIP       int      `json:"max_tentativas_ip"`
	TempoBloqueioMin      int      `json:"tempo_bloqueio_min"`
	ExpiracaoInatividadeM int      `json:"expiracao_inatividade_min"`
	IPsPermitidos         []string `json:"ips_permitidos"`
	TerminalHabilitado    bool     `json:"terminal_habilitado"`
}

// ConfigIA guarda apenas metadados (sem a API Key; a chave fica no cofre AES-256-GCM).
type ConfigIA struct {
	Provedor string `json:"provedor"`
	Endpoint string `json:"endpoint"`
	Modelo   string `json:"modelo"`
}

type Configuracao struct {
	Porta          int                `json:"porta"`
	SenhaHash      string             `json:"senha_hash,omitempty"`
	Usuarios       []UsuarioPainel    `json:"usuarios"`
	Seguranca      PoliticasSeguranca `json:"seguranca"`
	IA             ConfigIA           `json:"ia"`
	PermitirPAM    bool               `json:"permitir_pam"`
	Layout         LayoutDashboard    `json:"layout"`
	PrimeiroAcesso bool               `json:"-"`
	SenhaInicial   string             `json:"-"`
}

var (
	atual         *Configuracao
	mu            sync.RWMutex
	regexUsername = regexp.MustCompile(`^[a-z0-9._-]{3,32}$`)
	perfisValidos = map[string]bool{"admin": true, "operador": true, "leitor": true}
)

func politicasPadrao() PoliticasSeguranca {
	return PoliticasSeguranca{
		MaxTentativasIP:       5,
		TempoBloqueioMin:      15,
		ExpiracaoInatividadeM: 60,
		IPsPermitidos:         []string{},
		TerminalHabilitado:    true,
	}
}

func iaPadrao() ConfigIA {
	return ConfigIA{
		Provedor: "ollama",
		Endpoint: "http://127.0.0.1:11434",
		Modelo:   "qwen2.5:1.5b",
	}
}

func Carregar() (*Configuracao, error) {
	mu.Lock()
	defer mu.Unlock()

	if !arquivoExiste(ArquivoConfig) {
		senhaGerada, err := gerarSenhaAleatoria(12)
		if err != nil {
			return nil, fmt.Errorf("falha ao gerar senha inicial: %w", err)
		}

		hash, err := bcrypt.GenerateFromPassword([]byte(senhaGerada), bcrypt.DefaultCost)
		if err != nil {
			return nil, fmt.Errorf("falha ao gerar hash bcrypt: %w", err)
		}

		cfg := &Configuracao{
			Porta: 8080,
			Usuarios: []UsuarioPainel{
				{
					Username:  "admin",
					SenhaHash: string(hash),
					Perfil:    "admin",
					Ativo:     true,
				},
			},
			Seguranca:   politicasPadrao(),
			IA:          iaPadrao(),
			PermitirPAM: false,
			Layout: LayoutDashboard{
				Metricas: []string{"cpu", "memoria", "sistema", "discos"},
				Infra:    []string{"rede", "maquinas", "firewall", "shares", "usuarios", "webservers", "bancos", "logs"},
				Ocultos:  []string{},
			},
			PrimeiroAcesso: true,
			SenhaInicial:   senhaGerada,
		}

		if err := salvarSemLock(cfg); err != nil {
			return nil, err
		}

		atual = cfg
		return atual, nil
	}

	dados, err := os.ReadFile(ArquivoConfig)
	if err != nil {
		return nil, fmt.Errorf("falha ao ler %s: %w", ArquivoConfig, err)
	}

	var cfg Configuracao
	if err := json.Unmarshal(dados, &cfg); err != nil {
		return nil, fmt.Errorf("falha ao interpretar %s: %w", ArquivoConfig, err)
	}

	precisaSalvar := false
	if cfg.Porta == 0 {
		cfg.Porta = 8080
	}

	// Migração automática do modelo antigo de senha única para multi-usuário
	if len(cfg.Usuarios) == 0 && cfg.SenhaHash != "" {
		cfg.Usuarios = []UsuarioPainel{
			{
				Username:  "admin",
				SenhaHash: cfg.SenhaHash,
				Perfil:    "admin",
				Ativo:     true,
			},
		}
		cfg.SenhaHash = ""
		precisaSalvar = true
	}

	if cfg.Seguranca.MaxTentativasIP <= 0 {
		cfg.Seguranca = politicasPadrao()
		precisaSalvar = true
	}
	if cfg.Seguranca.IPsPermitidos == nil {
		cfg.Seguranca.IPsPermitidos = []string{}
	}

	if cfg.IA.Provedor == "" {
		cfg.IA = iaPadrao()
		precisaSalvar = true
	}

	if cfg.Layout.Metricas == nil {
		cfg.Layout.Metricas = []string{}
	}
	if cfg.Layout.Infra == nil {
		cfg.Layout.Infra = []string{}
	}
	if cfg.Layout.Ocultos == nil {
		cfg.Layout.Ocultos = []string{}
	}

	if precisaSalvar {
		_ = salvarSemLock(&cfg)
	}

	_ = os.Chmod(ArquivoConfig, 0600)
	atual = &cfg
	return atual, nil
}

func Obter() Configuracao {
	mu.RLock()
	defer mu.RUnlock()
	if atual == nil {
		return Configuracao{Porta: 8080, Seguranca: politicasPadrao(), IA: iaPadrao()}
	}
	copia := *atual
	copia.Usuarios = append([]UsuarioPainel(nil), atual.Usuarios...)
	copia.Seguranca.IPsPermitidos = append([]string(nil), atual.Seguranca.IPsPermitidos...)
	return copia
}

// ObterIA retorna os metadados de configuração da IA (nunca a API Key).
func ObterIA() ConfigIA {
	mu.RLock()
	defer mu.RUnlock()
	if atual == nil || atual.IA.Provedor == "" {
		return iaPadrao()
	}
	return atual.IA
}

// SalvarConfigIA atualiza provedor, endpoint e modelo da IA.
// A API Key não é passada aqui: ela vive no cofre AES-256-GCM (system/integridade.go).
func SalvarConfigIA(nova ConfigIA) error {
	nova.Provedor = strings.TrimSpace(nova.Provedor)
	nova.Endpoint = strings.TrimSpace(nova.Endpoint)
	nova.Modelo = strings.TrimSpace(nova.Modelo)

	if nova.Provedor != "ollama" && nova.Provedor != "gemini" && nova.Provedor != "openai_compat" {
		return fmt.Errorf("provedor inválido (use ollama, gemini ou openai_compat)")
	}
	if nova.Modelo == "" {
		return fmt.Errorf("o nome do modelo é obrigatório")
	}
	if nova.Provedor != "ollama" && nova.Endpoint == "" {
		return fmt.Errorf("o endpoint é obrigatório para provedores remotos")
	}

	mu.Lock()
	defer mu.Unlock()
	if atual == nil {
		return fmt.Errorf("configuração não inicializada")
	}
	atual.IA = nova
	return salvarSemLock(atual)
}

func AtualizarLayout(novoLayout LayoutDashboard) error {
	mu.Lock()
	defer mu.Unlock()

	if atual == nil {
		return fmt.Errorf("configuração não inicializada")
	}

	if novoLayout.Metricas == nil {
		novoLayout.Metricas = []string{}
	}
	if novoLayout.Infra == nil {
		novoLayout.Infra = []string{}
	}
	if novoLayout.Ocultos == nil {
		novoLayout.Ocultos = []string{}
	}

	atual.Layout = novoLayout
	return salvarSemLock(atual)
}

func AlterarSenhaUsuario(username, novaSenha string) error {
	if len(novaSenha) < 8 {
		return fmt.Errorf("a senha deve ter pelo menos 8 caracteres")
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(novaSenha), bcrypt.DefaultCost)
	if err != nil {
		return fmt.Errorf("falha ao criptografar nova senha: %w", err)
	}

	mu.Lock()
	defer mu.Unlock()
	if atual == nil {
		return fmt.Errorf("configuração não inicializada")
	}

	userNorm := strings.ToLower(strings.TrimSpace(username))
	for i := range atual.Usuarios {
		if atual.Usuarios[i].Username == userNorm {
			atual.Usuarios[i].SenhaHash = string(hash)
			return salvarSemLock(atual)
		}
	}
	return fmt.Errorf("usuário %q não encontrado", username)
}

func ListarUsuariosPublicos() []map[string]any {
	mu.RLock()
	defer mu.RUnlock()
	if atual == nil {
		return []map[string]any{}
	}
	lista := make([]map[string]any, 0, len(atual.Usuarios))
	for _, u := range atual.Usuarios {
		lista = append(lista, map[string]any{
			"username": u.Username,
			"perfil":   u.Perfil,
			"ativo":    u.Ativo,
		})
	}
	return lista
}

func SalvarUsuario(username, senha, perfil string, ativo bool) error {
	userNorm := strings.ToLower(strings.TrimSpace(username))
	if !regexUsername.MatchString(userNorm) {
		return fmt.Errorf("nome de usuário inválido (use 3 a 32 caracteres: a-z, 0-9, ponto, hífen ou _)")
	}
	if !perfisValidos[perfil] {
		return fmt.Errorf("perfil inválido (use admin, operador ou leitor)")
	}

	mu.Lock()
	defer mu.Unlock()
	if atual == nil {
		return fmt.Errorf("configuração não inicializada")
	}

	indice := -1
	adminsAtivos := 0
	for i, u := range atual.Usuarios {
		if u.Username == userNorm {
			indice = i
		} else if u.Perfil == "admin" && u.Ativo {
			adminsAtivos++
		}
	}

	if perfil == "admin" && ativo {
		adminsAtivos++
	}
	if adminsAtivos == 0 {
		return fmt.Errorf("o sistema precisa ter pelo menos um administrador ativo")
	}

	if indice >= 0 {
		if senha != "" {
			if len(senha) < 8 {
				return fmt.Errorf("a senha deve ter pelo menos 8 caracteres")
			}
			hash, err := bcrypt.GenerateFromPassword([]byte(senha), bcrypt.DefaultCost)
			if err != nil {
				return err
			}
			atual.Usuarios[indice].SenhaHash = string(hash)
		}
		atual.Usuarios[indice].Perfil = perfil
		atual.Usuarios[indice].Ativo = ativo
	} else {
		if len(senha) < 8 {
			return fmt.Errorf("a senha para novo usuário deve ter pelo menos 8 caracteres")
		}
		hash, err := bcrypt.GenerateFromPassword([]byte(senha), bcrypt.DefaultCost)
		if err != nil {
			return err
		}
		atual.Usuarios = append(atual.Usuarios, UsuarioPainel{
			Username:  userNorm,
			SenhaHash: string(hash),
			Perfil:    perfil,
			Ativo:     ativo,
		})
	}

	return salvarSemLock(atual)
}

func RemoverUsuario(username string) error {
	userNorm := strings.ToLower(strings.TrimSpace(username))

	mu.Lock()
	defer mu.Unlock()
	if atual == nil {
		return fmt.Errorf("configuração não inicializada")
	}

	novaLista := make([]UsuarioPainel, 0, len(atual.Usuarios))
	encontrado := false
	adminsAtivos := 0

	for _, u := range atual.Usuarios {
		if u.Username == userNorm {
			encontrado = true
			continue
		}
		if u.Perfil == "admin" && u.Ativo {
			adminsAtivos++
		}
		novaLista = append(novaLista, u)
	}

	if !encontrado {
		return fmt.Errorf("usuário não encontrado")
	}
	if adminsAtivos == 0 {
		return fmt.Errorf("não é possível remover o último administrador ativo")
	}

	atual.Usuarios = novaLista
	return salvarSemLock(atual)
}

func AtualizarPoliticasSeguranca(pol PoliticasSeguranca) error {
	if pol.MaxTentativasIP < 2 || pol.MaxTentativasIP > 50 {
		return fmt.Errorf("tentativas máximas deve estar entre 2 e 50")
	}
	if pol.TempoBloqueioMin < 1 || pol.TempoBloqueioMin > 1440 {
		return fmt.Errorf("tempo de bloqueio deve estar entre 1 e 1440 minutos")
	}
	if pol.ExpiracaoInatividadeM < 5 || pol.ExpiracaoInatividadeM > 1440 {
		return fmt.Errorf("expiração por inatividade deve estar entre 5 e 1440 minutos")
	}

	ipsLimpos := make([]string, 0, len(pol.IPsPermitidos))
	for _, item := range pol.IPsPermitidos {
		s := strings.TrimSpace(item)
		if s != "" {
			ipsLimpos = append(ipsLimpos, s)
		}
	}
	pol.IPsPermitidos = ipsLimpos

	mu.Lock()
	defer mu.Unlock()
	if atual == nil {
		return fmt.Errorf("configuração não inicializada")
	}

	atual.Seguranca = pol
	return salvarSemLock(atual)
}

func salvarSemLock(cfg *Configuracao) error {
	dados, err := json.MarshalIndent(cfg, "", "  ")
	if err != nil {
		return fmt.Errorf("falha ao serializar configuração: %w", err)
	}

	if err := os.WriteFile(ArquivoConfig, dados, 0600); err != nil {
		return fmt.Errorf("falha ao gravar %s: %w", ArquivoConfig, err)
	}

	return os.Chmod(ArquivoConfig, 0600)
}

func gerarSenhaAleatoria(bytesLen int) (string, error) {
	b := make([]byte, bytesLen)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}