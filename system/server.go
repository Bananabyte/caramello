package system

import (
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"meu-painel/config"
)

// RotasExtras permite que pacotes de cards nativos (CPU, Memória, Terminal, Logs) registrem suas rotas na API.
type RotasExtras func(mux *http.ServeMux)

// IniciarServidor configura o roteador HTTP/HTTPS, aplica o middleware de segurança e inicia a escuta.
func IniciarServidor(embedUI fs.FS, embedCards fs.FS, registrarNativos RotasExtras) error {
	if err := InicializarCatalogo(embedCards); err != nil {
		return fmt.Errorf("falha ao inicializar catálogo de cards: %w", err)
	}

	mux := http.NewServeMux()

	// 1. Páginas HTML principais (Shell e Login)
	mux.HandleFunc("GET /", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/" {
			http.NotFound(w, r)
			return
		}
		servirArquivoEmbed(w, r, embedUI, "system/ui/index.html")
	})

	mux.HandleFunc("GET /login", func(w http.ResponseWriter, r *http.Request) {
		servirArquivoEmbed(w, r, embedUI, "system/ui/login.html")
	})

	// 2. Arquivos estáticos da UI Base (/ui/* -> system/ui/*)
	subUI, err := fs.Sub(embedUI, "system/ui")
	if err != nil {
		return fmt.Errorf("falha ao mapear embed system/ui: %w", err)
	}
	mux.Handle("GET /ui/", http.StripPrefix("/ui/", http.FileServer(http.FS(subUI))))

	// 3. Arquivos estáticos dos Cards (Nativos embutidos + Plugins externos em disco)
	mux.HandleFunc("GET /cards/{id}/{arquivo...}", func(w http.ResponseWriter, r *http.Request) {
		cardID := r.PathValue("id")
		arquivo := filepath.ToSlash(filepath.Clean(r.PathValue("arquivo")))

		// Bloqueia acesso direto a scripts internos, código Go ou path traversal
		if !regexIDCard.MatchString(cardID) ||
			strings.Contains(arquivo, "..") ||
			strings.HasPrefix(arquivo, "scripts/") ||
			strings.HasSuffix(arquivo, ".go") {
			http.Error(w, "Acesso negado", http.StatusForbidden)
			return
		}

		manifesto, existe := ObterManifesto(cardID)
		if !existe {
			http.NotFound(w, r)
			return
		}

		if manifesto.Nativo {
			caminhoEmbed := filepath.ToSlash(filepath.Join("home/cards", cardID, arquivo))
			servirArquivoEmbed(w, r, embedCards, caminhoEmbed)
			return
		}

		caminhoDisco := filepath.Join(DiretorioPluginsExternos, cardID, filepath.FromSlash(arquivo))
		http.ServeFile(w, r, caminhoDisco)
	})

	// 4. API de Autenticação e Sessão
	mux.HandleFunc("POST /api/auth/login", handleLogin)
	mux.HandleFunc("POST /api/auth/logout", handleLogout)
	mux.HandleFunc("GET /api/auth/me", handleSessaoAtual)
	mux.HandleFunc("POST /api/auth/senha", handleAlterarSenha)

	// 5. API de Configuração de Layout e Catálogo de Plugins
	mux.HandleFunc("GET /api/config/layout", handleObterLayout)
	mux.HandleFunc("POST /api/config/layout", handleSalvarLayout)
	mux.HandleFunc("GET /api/plugins", handleListarPlugins)
	mux.HandleFunc("POST /api/plugins/instalar", handleInstalarPlugin)
	mux.HandleFunc("DELETE /api/plugins/{id}", handleRemoverPlugin)

	// 6. API da Ponte de Sistema (System Bridge)
	mux.HandleFunc("POST /api/bridge/script", handleExecutarScript)
	mux.HandleFunc("GET /api/bridge/arquivo", handleLerArquivo)
	mux.HandleFunc("GET /api/dependencias", handleVerificarDependencias)

	// 7. Registrar rotas específicas dos cards nativos (CPU, Memória, Sistema, Logs, Terminal)
	if registrarNativos != nil {
		registrarNativos(mux)
	}

	cfg := config.Obter()
	endereco := fmt.Sprintf(":%d", cfg.Porta)
	handlerProtegido := config.MiddlewareSeguranca(mux)

	fmt.Printf("🔒 Meu Painel ativo em https://0.0.0.0%s\n", endereco)
	return http.ListenAndServeTLS(endereco, config.ArquivoCert, config.ArquivoKey, handlerProtegido)
}

// --- Handlers de Autenticação ---

func handleLogin(w http.ResponseWriter, r *http.Request) {
	ip := config.ExtrairIP(r)
	if bloqueado, restante := config.IPBloqueado(ip); bloqueado {
		responderJSON(w, http.StatusTooManyRequests, map[string]any{
			"ok":   false,
			"erro": fmt.Sprintf("Muitas tentativas falhas. Tente novamente em %s.", restante),
		})
		return
	}

	var req struct {
		Senha string `json:"senha"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&req); err != nil {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": "Requisição inválida"})
		return
	}

	if !config.VerificarSenha(req.Senha) {
		config.RegistrarFalhaLogin(ip)
		RegistrarAuditoria(ip, "AUTH", "LOGIN_FALHA", "Senha incorreta")
		responderJSON(w, http.StatusUnauthorized, map[string]any{"ok": false, "erro": "Senha incorreta"})
		return
	}

	sessao, err := config.CriarSessao(ip)
	if err != nil {
		responderJSON(w, http.StatusInternalServerError, map[string]any{"ok": false, "erro": "Falha ao criar sessão"})
		return
	}

	http.SetCookie(w, &http.Cookie{
		Name:     config.NomeCookieSessao,
		Value:    sessao.Token,
		Path:     "/",
		Expires:  sessao.ExpiraEm,
		HttpOnly: true,
		Secure:   true,
		SameSite: http.SameSiteStrictMode,
	})

	RegistrarAuditoria(ip, "AUTH", "LOGIN_SUCESSO", "Sessão iniciada")
	responderJSON(w, http.StatusOK, map[string]any{
		"ok":         true,
		"csrf_token": sessao.CSRFToken,
	})
}

func handleLogout(w http.ResponseWriter, r *http.Request) {
	if cookie, err := r.Cookie(config.NomeCookieSessao); err == nil {
		config.EncerrarSessao(cookie.Value)
	}
	http.SetCookie(w, &http.Cookie{
		Name:     config.NomeCookieSessao,
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
		Secure:   true,
		SameSite: http.SameSiteStrictMode,
	})
	responderJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func handleSessaoAtual(w http.ResponseWriter, r *http.Request) {
	sessao, ok := config.ObterSessao(r)
	if !ok {
		responderJSON(w, http.StatusUnauthorized, map[string]any{"ok": false})
		return
	}
	responderJSON(w, http.StatusOK, map[string]any{
		"ok":         true,
		"csrf_token": sessao.CSRFToken,
	})
}

func handleAlterarSenha(w http.ResponseWriter, r *http.Request) {
	ip := config.ExtrairIP(r)
	var req struct {
		SenhaAtual string `json:"senha_atual"`
		NovaSenha  string `json:"nova_senha"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&req); err != nil {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": "Dados inválidos"})
		return
	}

	if !config.VerificarSenha(req.SenhaAtual) {
		responderJSON(w, http.StatusUnauthorized, map[string]any{"ok": false, "erro": "Senha atual incorreta"})
		return
	}

	if err := config.AlterarSenha(req.NovaSenha); err != nil {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": err.Error()})
		return
	}

	RegistrarAuditoria(ip, "AUTH", "SENHA_ALTERADA", "Senha mestra do painel atualizada")
	responderJSON(w, http.StatusOK, map[string]any{"ok": true, "mensagem": "Senha atualizada com sucesso"})
}

// --- Handlers de Layout e Plugins ---

func handleObterLayout(w http.ResponseWriter, r *http.Request) {
	cfg := config.Obter()
	cards := ListarCards()
	responderJSON(w, http.StatusOK, map[string]any{
		"ok":     true,
		"layout": cfg.Layout,
		"cards":  cards,
	})
}

func handleSalvarLayout(w http.ResponseWriter, r *http.Request) {
	ip := config.ExtrairIP(r)
	var novoLayout config.LayoutDashboard
	if err := json.NewDecoder(io.LimitReader(r.Body, 64*1024)).Decode(&novoLayout); err != nil {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": "Layout JSON inválido"})
		return
	}

	if err := config.AtualizarLayout(novoLayout); err != nil {
		responderJSON(w, http.StatusInternalServerError, map[string]any{"ok": false, "erro": err.Error()})
		return
	}

	RegistrarAuditoria(ip, "CONFIG", "LAYOUT_ATUALIZADO", "Ordem e visibilidade dos cards salvas")
	responderJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func handleListarPlugins(w http.ResponseWriter, r *http.Request) {
	responderJSON(w, http.StatusOK, map[string]any{
		"ok":    true,
		"cards": ListarCards(),
	})
}

func handleInstalarPlugin(w http.ResponseWriter, r *http.Request) {
	ip := config.ExtrairIP(r)

	// Limite máximo de upload de 20 MB para pacotes ZIP
	r.Body = http.MaxBytesReader(w, r.Body, 20*1024*1024)
	if err := r.ParseMultipartForm(20 * 1024 * 1024); err != nil {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": "Arquivo excede 20 MB ou formulário inválido"})
		return
	}

	arquivo, _, err := r.FormFile("plugin")
	if err != nil {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": "Campo 'plugin' (.zip) ausente"})
		return
	}
	defer arquivo.Close()

	conteudo, err := io.ReadAll(arquivo)
	if err != nil {
		responderJSON(w, http.StatusInternalServerError, map[string]any{"ok": false, "erro": "Falha ao ler upload"})
		return
	}

	manifesto, err := InstalarPluginZip(conteudo)
	if err != nil {
		RegistrarAuditoria(ip, "PLUGINS", "INSTALACAO_REJEITADA", err.Error())
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": err.Error()})
		return
	}

	// Adiciona o novo card automaticamente ao layout ativo caso ainda não esteja listado
	cfg := config.Obter()
	jaExiste := false
	for _, id := range append(append(cfg.Layout.Metricas, cfg.Layout.Infra...), cfg.Layout.Ocultos...) {
		if id == manifesto.ID {
			jaExiste = true
			break
		}
	}
	if !jaExiste {
		if manifesto.Grupo == "metricas" {
			cfg.Layout.Metricas = append(cfg.Layout.Metricas, manifesto.ID)
		} else {
			cfg.Layout.Infra = append(cfg.Layout.Infra, manifesto.ID)
		}
		_ = config.AtualizarLayout(cfg.Layout)
	}

	RegistrarAuditoria(ip, "PLUGINS", "INSTALADO", fmt.Sprintf("Plugin %s (%s) instalado", manifesto.ID, manifesto.Nome))
	responderJSON(w, http.StatusOK, map[string]any{
		"ok":       true,
		"manifest": manifesto,
	})
}

func handleRemoverPlugin(w http.ResponseWriter, r *http.Request) {
	ip := config.ExtrairIP(r)
	id := r.PathValue("id")

	if err := RemoverPlugin(id); err != nil {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": err.Error()})
		return
	}

	// Remove o card do layout salvo
	cfg := config.Obter()
	cfg.Layout.Metricas = removerDaLista(cfg.Layout.Metricas, id)
	cfg.Layout.Infra = removerDaLista(cfg.Layout.Infra, id)
	cfg.Layout.Ocultos = removerDaLista(cfg.Layout.Ocultos, id)
	_ = config.AtualizarLayout(cfg.Layout)

	RegistrarAuditoria(ip, "PLUGINS", "REMOVIDO", fmt.Sprintf("Plugin %s removido", id))
	responderJSON(w, http.StatusOK, map[string]any{"ok": true})
}

// --- Handlers da Ponte de Sistema ---

func handleExecutarScript(w http.ResponseWriter, r *http.Request) {
	ip := config.ExtrairIP(r)
	var req struct {
		CardID     string            `json:"card_id"`
		Script     string            `json:"script"`
		Parametros map[string]string `json:"parametros"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 64*1024)).Decode(&req); err != nil {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": "JSON inválido"})
		return
	}

	res, err := ExecutarScriptPlugin(ip, req.CardID, req.Script, req.Parametros)
	if err != nil {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": err.Error()})
		return
	}

	responderJSON(w, http.StatusOK, res)
}

func handleLerArquivo(w http.ResponseWriter, r *http.Request) {
	caminho := r.URL.Query().Get("caminho")
	if caminho == "" {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": "Parâmetro 'caminho' obrigatório"})
		return
	}

	conteudo, err := LerArquivoPermitido(caminho)
	if err != nil {
		responderJSON(w, http.StatusForbidden, map[string]any{"ok": false, "erro": err.Error()})
		return
	}

	responderJSON(w, http.StatusOK, map[string]any{
		"ok":       true,
		"conteudo": conteudo,
	})
}

func handleVerificarDependencias(w http.ResponseWriter, r *http.Request) {
	listaRaw := r.URL.Query().Get("comandos")
	if listaRaw == "" {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": "Informe os comandos separados por vírgula"})
		return
	}
	comandos := strings.Split(listaRaw, ",")
	responderJSON(w, http.StatusOK, map[string]any{
		"ok":           true,
		"dependencias": VerificarListaDependencias(comandos),
	})
}

// --- Helpers Internos ---

func servirArquivoEmbed(w http.ResponseWriter, r *http.Request, sistema fs.FS, caminho string) {
	dados, err := fs.ReadFile(sistema, caminho)
	if err != nil {
		http.NotFound(w, r)
		return
	}

	switch filepath.Ext(caminho) {
	case ".html":
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
	case ".css":
		w.Header().Set("Content-Type", "text/css; charset=utf-8")
	case ".js":
		w.Header().Set("Content-Type", "application/javascript; charset=utf-8")
	case ".json":
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
	}

	_, _ = w.Write(dados)
}

func responderJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func removerDaLista(lista []string, alvo string) []string {
	nova := make([]string, 0, len(lista))
	for _, item := range lista {
		if item != alvo {
			nova = append(nova, item)
		}
	}
	return nova
}

var _ = os.ErrNotExist
