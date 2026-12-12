package config

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"os"
	"sync"

	"golang.org/x/crypto/bcrypt"
)

const ArquivoConfig = "config.json"

// LayoutDashboard armazena a ordem e visibilidade dos cards escolhida pelo usuário
type LayoutDashboard struct {
	Metricas []string `json:"metricas"`
	Infra    []string `json:"infra"`
	Ocultos  []string `json:"ocultos"`
}

// Configuracao representa o estado persistente do Meu Painel
type Configuracao struct {
	Porta          int             `json:"porta"`
	SenhaHash      string          `json:"senha_hash"`
	PermitirPAM    bool            `json:"permitir_pam"`
	Layout         LayoutDashboard `json:"layout"`
	PrimeiroAcesso bool            `json:"-"`
	SenhaInicial   string          `json:"-"`
}

var (
	atual *Configuracao
	mu    sync.RWMutex
)

// Carregar inicializa ou lê o arquivo config.json com permissão 0600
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
			Porta:       8080,
			SenhaHash:   string(hash),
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

	if cfg.Porta == 0 {
		cfg.Porta = 8080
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

	_ = os.Chmod(ArquivoConfig, 0600)
	atual = &cfg
	return atual, nil
}

// Obter retorna uma cópia segura da configuração atual
func Obter() Configuracao {
	mu.RLock()
	defer mu.RUnlock()
	if atual == nil {
		return Configuracao{Porta: 8080}
	}
	return *atual
}

// AtualizarLayout salva a nova ordem e visibilidade dos cards no disco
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

// AlterarSenha atualiza a senha mestra do painel com hash bcrypt
func AlterarSenha(novaSenha string) error {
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

	atual.SenhaHash = string(hash)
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
