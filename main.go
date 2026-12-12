package main

import (
	"embed"
	"fmt"
	"log"
	"net/http"
	"os"

	"meu-painel/config"
	"meu-painel/home/cards/cpu"
	"meu-painel/home/cards/logs"
	"meu-painel/home/cards/memoria"
	"meu-painel/home/cards/sistema"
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

	if err := config.GarantirCertificados(); err != nil {
		log.Fatalf("Erro fatal ao configurar TLS: %v", err)
	}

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

	rotasNativos := func(mux *http.ServeMux) {
		terminal.RegistrarRotas(mux)
		cpu.RegistrarRotas(mux)
		memoria.RegistrarRotas(mux)
		sistema.RegistrarRotas(mux)
		logs.RegistrarRotas(mux)
	}

	if err := system.IniciarServidor(embedUI, embedCards, rotasNativos); err != nil {
		log.Fatalf("Erro fatal no servidor HTTPS: %v", err)
	}
}
