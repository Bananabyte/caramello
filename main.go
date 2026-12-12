package main

import (
	"embed"
	"fmt"
	"log"
	"net/http"
	"os"

	"meu-painel/config"
	"meu-painel/home/cards/cpu"
	"meu-painel/system"
	"meu-painel/system/ui/terminal"
)

//go:embed system/ui
var embedUI embed.FS

//go:embed all:home/cards
var embedCards embed.FS

func main() {
	if os.Geteuid() != 0 {
		log.Println("⚠️  Aviso: Meu Painel não está rodando como root. Algumas operações administrativas podem falhar.")
	}

	// 1. Garantir certificados TLS autoassinados (cert.pem e key.pem)
	if err := config.GarantirCertificados(); err != nil {
		log.Fatalf("Erro fatal ao configurar TLS: %v", err)
	}

	// 2. Carregar ou inicializar configuração e senha mestra
	cfg, err := config.Carregar()
	if err != nil {
		log.Fatalf("Erro fatal ao carregar configuração: %v", err)
	}

	if cfg.PrimeiroAcesso {
		fmt.Println("==================================================================")
		fmt.Println("🔐 PRIMEIRO ACESSO DETECTADO — SENHA DE ADMINISTRADOR GERADA:")
		fmt.Printf("👉 Senha: %s\n", cfg.SenhaInicial)
		fmt.Println("⚠️  Guarde esta senha em local seguro. Ela não será exibida novamente.")
		fmt.Println("==================================================================")
	}

	// 3. Registrar rotas dos módulos nativos (Terminal Web e cards Core)
	rotasNativos := func(mux *http.ServeMux) {
		terminal.RegistrarRotas(mux)
		cpu.RegistrarRotas(mux)
	}

	// 4. Iniciar servidor HTTPS com todas as camadas de proteção
	if err := system.IniciarServidor(embedUI, embedCards, rotasNativos); err != nil {
		log.Fatalf("Erro fatal no servidor HTTPS: %v", err)
	}
}
