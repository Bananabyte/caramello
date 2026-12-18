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

type RotasExtras func(mux *http.ServeMux)

func IniciarServidor(embedUI fs.FS, embedCards fs.FS, registrarNativos RotasExtras) error {
	if err := InicializarCatalogo(embedCards); err != nil {
		return fmt.Errorf("falha ao inicializar catálogo de cards: %w", err)
	}

	mux := http.NewServeMux()

	// 1. Páginas HTML principais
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

	// 2. Arquivos estáticos da UI Base
	subUI, err := fs.Sub(embedUI, "system/ui")
	if err != nil {
		return fmt.Errorf("falha ao mapear embed system/ui: %w", err)
	}
	mux.Handle("GET /ui/", http.StripPrefix("/ui/", http.FileServer(http.FS(subUI))))

	// 3. Arquivos estáticos dos Cards
	mux.HandleFunc("GET /cards/{id}/{arquivo...}", func(w http.ResponseWriter, r *http.Request) {
		cardID := r.PathValue("id")
		arquivo := filepath.ToSlash(filepath.Clean(r.PathValue("arquivo")))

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

	// 5. API de Usuários, Segurança e Auditoria (Admin)
	mux.HandleFunc("GET /api/usuarios", handleListarUsuarios)
	mux.HandleFunc("POST /api/usuarios", handleSalvarUsuario)
	mux.HandleFunc("DELETE /api/usuarios/{username}", handleRemoverUsuario)
	mux.HandleFunc("GET /api/seguranca/politicas", handleObterPoliticas)
	mux.HandleFunc("POST /api/seguranca/politicas", handleSalvarPoliticas)
	mux.HandleFunc("POST /api/seguranca/desbloquear-ip", handleDesbloquearIP)
	mux.HandleFunc("GET /api/auditoria", handleObterAuditoria)

	// 6. API de Configuração de Layout e Plugins
	mux.HandleFunc("GET /api/config/layout", handleObterLayout)
	mux.HandleFunc("POST /api/config/layout", handleSalvarLayout)
	mux.HandleFunc("GET /api/plugins", handleListarPlugins)
	mux.HandleFunc("POST /api/plugins/instalar", handleInstalarPlugin)
	mux.HandleFunc("DELETE /api/plugins/{id}", handleRemoverPlugin)

	// 7. API da Ponte de Sistema
	mux.HandleFunc("POST /api/bridge/script", handleExecutarScript)
	mux.HandleFunc("GET /api/bridge/arquivo", handleLerArquivo)
	mux.HandleFunc("GET /api/dependencias", handleVerificarDependencias)

	// 8. API do Assistente de IA
	mux.HandleFunc("GET /api/ia/config", handleObterConfigIA)
	mux.HandleFunc("POST /api/ia/config", handleSalvarConfigIA)
	RegistrarRotasFleet(mux)

	if registrarNativos != nil {
		registrarNativos(mux)
	}

	cfg := config.Obter()
	endereco := fmt.Sprintf(":%d", cfg.Porta)
	handlerProtegido := config.MiddlewareSeguranca(mux)

	fmt.Printf("🔒 Meu Painel ativo em https://0.0.0.0%s\n", endereco)
	return http.ListenAndServeTLS(endereco, config.ArquivoCert, config.ArquivoKey, handlerProtegido)
}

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
		Usuario string `json:"usuario"`
		Senha   string `json:"senha"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&req); err != nil {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": "Requisição inválida"})
		return
	}

	userLogin := strings.TrimSpace(req.Usuario)
	if userLogin == "" {
		userLogin = "admin"
	}

	usuario, ok := config.AutenticarUsuario(userLogin, req.Senha)
	if !ok {
		banidoAgora := config.RegistrarFalhaLogin(ip)
		if banidoAgora {
			RegistrarAuditoria(ip, "DEFESA", "IP_BLOQUEADO", fmt.Sprintf("Bloqueio automático após tentativas falhas (user=%s)", userLogin))
		} else {
			RegistrarAuditoria(ip, "AUTH", "LOGIN_FALHA", fmt.Sprintf("Falha de login para usuário '%s'", userLogin))
		}
		responderJSON(w, http.StatusUnauthorized, map[string]any{"ok": false, "erro": "Usuário ou senha incorretos"})
		return
	}

	sessao, err := config.CriarSessao(usuario, ip)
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

	RegistrarAuditoria(ip, "AUTH", "LOGIN_SUCESSO", fmt.Sprintf("Usuário '%s' (%s) autenticado", usuario.Username, usuario.Perfil))
	responderJSON(w, http.StatusOK, map[string]any{
		"ok":         true,
		"csrf_token": sessao.CSRFToken,
		"usuario":    usuario.Username,
		"perfil":     usuario.Perfil,
	})
}

func handleLogout(w http.ResponseWriter, r *http.Request) {
	ip := config.ExtrairIP(r)
	if sessao, ok := config.ObterSessao(r); ok {
		RegistrarAuditoria(ip, "AUTH", "LOGOUT", fmt.Sprintf("Usuário '%s' encerrou sessão", sessao.Username))
	}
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
	cfg := config.Obter()
	responderJSON(w, http.StatusOK, map[string]any{
		"ok":                  true,
		"csrf_token":          sessao.CSRFToken,
		"usuario":             sessao.Username,
		"perfil":              sessao.Perfil,
		"terminal_habilitado": cfg.Seguranca.TerminalHabilitado,
	})
}

func handleAlterarSenha(w http.ResponseWriter, r *http.Request) {
	ip := config.ExtrairIP(r)
	sessao, ok := config.ObterSessao(r)
	if !ok {
		responderJSON(w, http.StatusUnauthorized, map[string]any{"ok": false, "erro": "Não autenticado"})
		return
	}

	var req struct {
		SenhaAtual string `json:"senha_atual"`
		NovaSenha  string `json:"nova_senha"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&req); err != nil {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": "Dados inválidos"})
		return
	}

	if !config.VerificarSenhaUsuario(sessao.Username, req.SenhaAtual) {
		responderJSON(w, http.StatusUnauthorized, map[string]any{"ok": false, "erro": "Senha atual incorreta"})
		return
	}

	if err := config.AlterarSenhaUsuario(sessao.Username, req.NovaSenha); err != nil {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": err.Error()})
		return
	}

	RegistrarAuditoria(ip, "AUTH", "SENHA_ALTERADA", fmt.Sprintf("Usuário '%s' alterou a própria senha", sessao.Username))
	responderJSON(w, http.StatusOK, map[string]any{"ok": true, "mensagem": "Senha atualizada com sucesso"})
}

func handleListarUsuarios(w http.ResponseWriter, r *http.Request) {
	responderJSON(w, http.StatusOK, map[string]any{
		"ok":       true,
		"usuarios": config.ListarUsuariosPublicos(),
	})
}

func handleSalvarUsuario(w http.ResponseWriter, r *http.Request) {
	ip := config.ExtrairIP(r)
	sessao, _ := config.ObterSessao(r)

	var req struct {
		Username string `json:"username"`
		Senha    string `json:"senha"`
		Perfil   string `json:"perfil"`
		Ativo    bool   `json:"ativo"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&req); err != nil {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": "Dados inválidos"})
		return
	}

	if err := config.SalvarUsuario(req.Username, req.Senha, req.Perfil, req.Ativo); err != nil {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": err.Error()})
		return
	}

	if !req.Ativo {
		config.EncerrarSessoesUsuario(strings.ToLower(strings.TrimSpace(req.Username)))
	}

	RegistrarAuditoria(ip, "ACESSO", "USUARIO_SALVO", fmt.Sprintf("Admin '%s' salvou usuário '%s' (perfil=%s, ativo=%v)", sessao.Username, req.Username, req.Perfil, req.Ativo))
	responderJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func handleRemoverUsuario(w http.ResponseWriter, r *http.Request) {
	ip := config.ExtrairIP(r)
	sessao, _ := config.ObterSessao(r)
	alvo := r.PathValue("username")

	if sessao != nil && strings.EqualFold(sessao.Username, alvo) {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": "Você não pode excluir o usuário logado atualmente"})
		return
	}

	if err := config.RemoverUsuario(alvo); err != nil {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": err.Error()})
		return
	}

	config.EncerrarSessoesUsuario(strings.ToLower(strings.TrimSpace(alvo)))
	RegistrarAuditoria(ip, "ACESSO", "USUARIO_REMOVIDO", fmt.Sprintf("Admin '%s' removeu usuário '%s'", sessao.Username, alvo))
	responderJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func handleObterPoliticas(w http.ResponseWriter, r *http.Request) {
	cfg := config.Obter()
	responderJSON(w, http.StatusOK, map[string]any{
		"ok":             true,
		"politicas":      cfg.Seguranca,
		"ips_bloqueados": config.ListarIPsBloqueados(),
	})
}

func handleSalvarPoliticas(w http.ResponseWriter, r *http.Request) {
	ip := config.ExtrairIP(r)
	sessao, _ := config.ObterSessao(r)

	var pol config.PoliticasSeguranca
	if err := json.NewDecoder(io.LimitReader(r.Body, 16*1024)).Decode(&pol); err != nil {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": "JSON inválido"})
		return
	}

	if err := config.AtualizarPoliticasSeguranca(pol); err != nil {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": err.Error()})
		return
	}

	RegistrarAuditoria(ip, "DEFESA", "POLITICAS_ATUALIZADAS", fmt.Sprintf("Admin '%s' atualizou políticas (max=%d, bloq=%dm, inat=%dm, term=%v)", sessao.Username, pol.MaxTentativasIP, pol.TempoBloqueioMin, pol.ExpiracaoInatividadeM, pol.TerminalHabilitado))
	responderJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func handleDesbloquearIP(w http.ResponseWriter, r *http.Request) {
	ip := config.ExtrairIP(r)
	sessao, _ := config.ObterSessao(r)

	var req struct {
		IP string `json:"ip"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 1024)).Decode(&req); err != nil || strings.TrimSpace(req.IP) == "" {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": "IP inválido"})
		return
	}

	config.DesbloquearIP(req.IP)
	RegistrarAuditoria(ip, "DEFESA", "IP_DESBLOQUEADO", fmt.Sprintf("Admin '%s' desbloqueou manualmente o IP %s", sessao.Username, req.IP))
	responderJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func handleObterAuditoria(w http.ResponseWriter, r *http.Request) {
	responderJSON(w, http.StatusOK, map[string]any{
		"ok":      true,
		"eventos": LerUltimasAuditorias(150),
	})
}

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
	sessao, _ := config.ObterSessao(r)
	var novoLayout config.LayoutDashboard
	if err := json.NewDecoder(io.LimitReader(r.Body, 64*1024)).Decode(&novoLayout); err != nil {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": "Layout JSON inválido"})
		return
	}

	if err := config.AtualizarLayout(novoLayout); err != nil {
		responderJSON(w, http.StatusInternalServerError, map[string]any{"ok": false, "erro": err.Error()})
		return
	}

	RegistrarAuditoria(ip, "CONFIG", "LAYOUT_ATUALIZADO", fmt.Sprintf("Admin '%s' salvou ordem dos cards", sessao.Username))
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
	sessao, _ := config.ObterSessao(r)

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

	RegistrarAuditoria(ip, "PLUGINS", "INSTALADO", fmt.Sprintf("Admin '%s' instalou plugin %s (%s)", sessao.Username, manifesto.ID, manifesto.Nome))
	responderJSON(w, http.StatusOK, map[string]any{
		"ok":       true,
		"manifest": manifesto,
	})
}

func handleRemoverPlugin(w http.ResponseWriter, r *http.Request) {
	ip := config.ExtrairIP(r)
	sessao, _ := config.ObterSessao(r)
	id := r.PathValue("id")

	if err := RemoverPlugin(id); err != nil {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": err.Error()})
		return
	}

	cfg := config.Obter()
	cfg.Layout.Metricas = removerDaLista(cfg.Layout.Metricas, id)
	cfg.Layout.Infra = removerDaLista(cfg.Layout.Infra, id)
	cfg.Layout.Ocultos = removerDaLista(cfg.Layout.Ocultos, id)
	_ = config.AtualizarLayout(cfg.Layout)

	RegistrarAuditoria(ip, "PLUGINS", "REMOVIDO", fmt.Sprintf("Admin '%s' removeu plugin %s", sessao.Username, id))
	responderJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func handleExecutarScript(w http.ResponseWriter, r *http.Request) {
	ip := config.ExtrairIP(r)
	sessao, ok := config.ObterSessao(r)
	if !ok {
		responderJSON(w, http.StatusUnauthorized, map[string]any{"ok": false, "erro": "Não autenticado"})
		return
	}

	var req struct {
		CardID     string            `json:"card_id"`
		Script     string            `json:"script"`
		Parametros map[string]string `json:"parametros"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 64*1024)).Decode(&req); err != nil {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": "JSON inválido"})
		return
	}

	if sessao.Perfil == "leitor" &&
		!strings.HasPrefix(req.Script, "listar") &&
		!strings.HasPrefix(req.Script, "status") &&
		!strings.HasPrefix(req.Script, "detalhes") {
		RegistrarAuditoria(ip, "RBAC", "BLOQUEIO_LEITOR", fmt.Sprintf("Leitor '%s' tentou executar %s/%s", sessao.Username, req.CardID, req.Script))
		responderJSON(w, http.StatusForbidden, map[string]any{"ok": false, "erro": "Perfil Somente Leitura não pode executar alterações"})
		return
	}

	ator := fmt.Sprintf("%s@%s", sessao.Username, ip)
	res, err := ExecutarScriptPlugin(ator, req.CardID, req.Script, req.Parametros)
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

func handleObterConfigIA(w http.ResponseWriter, r *http.Request) {
	cfgIA := config.ObterIA()
	chave, _ := LerSegredoCofre("ia:apikey")
	responderJSON(w, http.StatusOK, map[string]any{
		"ok":         true,
		"provedor":   cfgIA.Provedor,
		"endpoint":   cfgIA.Endpoint,
		"modelo":     cfgIA.Modelo,
		"tem_apikey": chave != "",
	})
}

func handleSalvarConfigIA(w http.ResponseWriter, r *http.Request) {
	ip := config.ExtrairIP(r)
	sessao, ok := config.ObterSessao(r)
	if !ok {
		responderJSON(w, http.StatusUnauthorized, map[string]any{"ok": false, "erro": "Não autenticado"})
		return
	}
	if sessao.Perfil == "leitor" {
		responderJSON(w, http.StatusForbidden, map[string]any{"ok": false, "erro": "Perfil Somente Leitura não pode alterar configurações de IA"})
		return
	}

	var req struct {
		Provedor string `json:"provedor"`
		Endpoint string `json:"endpoint"`
		Modelo   string `json:"modelo"`
		APIKey   string `json:"apikey"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 8*1024)).Decode(&req); err != nil {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": "JSON inválido"})
		return
	}

	if err := config.SalvarConfigIA(config.ConfigIA{
		Provedor: req.Provedor,
		Endpoint: req.Endpoint,
		Modelo:   req.Modelo,
	}); err != nil {
		responderJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "erro": err.Error()})
		return
	}

	if strings.TrimSpace(req.APIKey) != "" {
		if err := SalvarSegredoCofre("ia:apikey", strings.TrimSpace(req.APIKey)); err != nil {
			responderJSON(w, http.StatusInternalServerError, map[string]any{"ok": false, "erro": "Falha ao salvar chave no cofre"})
			return
		}
		RegistrarAuditoria(ip, "IA", "APIKEY_ATUALIZADA", fmt.Sprintf("Usuário '%s' atualizou a API Key do Assistente IA no cofre", sessao.Username))
	}

	RegistrarAuditoria(ip, "IA", "CONFIG_ATUALIZADA", fmt.Sprintf("Usuário '%s' atualizou config IA (provedor=%s, modelo=%s)", sessao.Username, req.Provedor, req.Modelo))
	responderJSON(w, http.StatusOK, map[string]any{"ok": true})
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
