package bancos

import (
	"encoding/json"
	"fmt"
	"net/http"
	"os/exec"
	"strconv"
	"strings"
)

type BancoInfo struct {
	ID      string `json:"id"`
	Nome    string `json:"nome"`
	Status  string `json:"status"`
	Porta   string `json:"porta"`
	QtdDBs  int    `json:"qtd_dbs"`
	Detalhe string `json:"detalhe"`
}

type BancoDetalhado struct {
	Nome     string `json:"nome"`
	Charset  string `json:"charset"`
	Tabelas  int    `json:"tabelas"`
	Tamanho  string `json:"tamanho"`
}

type motorConfig struct {
	id         string
	nome       string
	binarios   []string
	globsPaths []string
	servicos   []string
	porta      string
}

func ObterDados() []BancoInfo {
	motores := []motorConfig{
		{id: "mariadb", nome: "MariaDB", binarios: []string{"mariadbd", "mysqld"}, servicos: []string{"mariadb", "mysql"}, porta: "3306"},
		{id: "postgresql", nome: "PostgreSQL", binarios: []string{"postgres"}, globsPaths: []string{"/usr/lib/postgresql/*/bin/postgres", "/usr/pgsql-*/bin/postgres"}, servicos: []string{"postgresql"}, porta: "5432"},
		{id: "mysql", nome: "MySQL", binarios: []string{"mysqld"}, servicos: []string{"mysql", "mysqld"}, porta: "3306"},
		{id: "mongodb", nome: "MongoDB", binarios: []string{"mongod"}, servicos: []string{"mongod", "mongodb"}, porta: "27017"},
		{id: "redis", nome: "Redis", binarios: []string{"redis-server"}, servicos: []string{"redis-server", "redis"}, porta: "6379"},
	}

	lista := make([]BancoInfo, 0)
	jaDetectado := make(map[string]bool)

	for _, m := range motores {
		if !motorInstalado(m) { continue }
		if m.id == "mysql" && jaDetectado["mariadb"] && ehMariaDB() { continue }
		if m.id == "mariadb" && !ehMariaDB() { continue }

		jaDetectado[m.id] = true
		status := verificarStatusServico(m.servicos, m.binarios)
		qtd := contarBancos(m.id, status)

		detalhe := "Porta " + m.porta
		if qtd > 0 {
			detalhe += " • " + itoa(qtd) + " bancos"
		}

		lista = append(lista, BancoInfo{
			ID: m.id, Nome: m.nome, Status: status, Porta: m.porta, QtdDBs: qtd, Detalhe: detalhe,
		})
	}
	return lista
}

func motorInstalado(m motorConfig) bool {
	for _, b := range m.binarios {
		if _, err := exec.LookPath(b); err == nil { return true }
	}
	for _, srv := range m.servicos {
		out, err := exec.Command("systemctl", "list-unit-files", srv+".service").Output()
		if err == nil && strings.Contains(string(out), srv+".service") { return true }
	}
	return false
}

func ehMariaDB() bool {
	out, err := exec.Command("mysqld", "--version").Output()
	if err != nil { out, err = exec.Command("mariadbd", "--version").Output() }
	if err != nil { return false }
	return strings.Contains(strings.ToLower(string(out)), "mariadb")
}

func verificarStatusServico(servicos []string, binarios []string) string {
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

func contarBancos(id, status string) int {
	if status != "ativo" { return 0 }
	switch id {
	case "mariadb", "mysql":
		out, err := exec.Command("mysql", "-u", "root", "-N", "-e", "SHOW DATABASES;").Output()
		if err == nil {
			linhas := strings.Split(strings.TrimSpace(string(out)), "\n")
			total := 0
			for _, l := range linhas {
				l = strings.TrimSpace(l)
				if l != "" && l != "information_schema" && l != "performance_schema" && l != "mysql" && l != "sys" { total++ }
			}
			return total
		}
	case "postgresql":
		out, err := exec.Command("su", "-", "postgres", "-c", "psql -At -c \"SELECT datname FROM pg_database WHERE datistemplate = false;\"").Output()
		if err == nil {
			linhas := strings.Split(strings.TrimSpace(string(out)), "\n")
			total := 0
			for _, l := range linhas { if strings.TrimSpace(l) != "" { total++ } }
			return total
		}
	case "redis":
		// Redis tem 16 bancos por padrão
		return 16
	}
	return 0
}

func itoa(n int) string {
	return strconv.Itoa(n)
}

type RequisicaoBanco struct {
	Acao      string `json:"acao"`
	Servico   string `json:"servico"`
	Ativo     bool   `json:"ativo"`
	Tipo      string `json:"tipo"`
	NomeDB    string `json:"nome_db"`
	Charset   string `json:"charset"`
	Collate   string `json:"collate"`
	Usuario   string `json:"usuario"`
	Senha     string `json:"senha"`
	Host      string `json:"host"`
	Permissao string `json:"permissao"`
}

func HandlerGerenciar(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Método não permitido", http.StatusMethodNotAllowed)
		return
	}

	var req RequisicaoBanco
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "JSON inválido", http.StatusBadRequest)
		return
	}

	var err error
	switch req.Acao {
	case "servico":
		err = controlarServico(req.Servico, req.Ativo)
	case "criar_banco":
		err = criarBanco(req)
	case "alterar_banco":
		err = alterarBanco(req)
	case "criar_usuario":
		err = criarUsuario(req)
	case "apagar_banco":
		err = apagarBanco(req)
	case "listar_bancos":
		lista, e := listarBancosDetalhado(req.Tipo)
		if e != nil {
			http.Error(w, e.Error(), http.StatusInternalServerError)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(lista)
		return
	default:
		http.Error(w, "Ação inválida", http.StatusBadRequest)
		return
	}

	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.Write([]byte(`{"status":"ok"}`))
}

func controlarServico(servico string, ativar bool) error {
	acao := "start"
	if !ativar { acao = "stop" }
	if err := exec.Command("systemctl", acao, servico).Run(); err != nil {
		if servico == "mariadb" { return exec.Command("systemctl", acao, "mysql").Run() }
		if servico == "mysql" { return exec.Command("systemctl", acao, "mariadb").Run() }
		return err
	}
	return nil
}

func listarBancosDetalhado(tipo string) ([]BancoDetalhado, error) {
	lista := make([]BancoDetalhado, 0)

	switch tipo {
	case "postgresql":
		query := `SELECT datname, pg_encoding_to_char(encoding), pg_database_size(datname) FROM pg_database WHERE datistemplate = false;`
		cmd := exec.Command("su", "-", "postgres", "-c", "psql -At -c \""+query+"\"")
		out, err := cmd.Output()
		if err != nil {
			var stderr string
			if exitErr, ok := err.(*exec.ExitError); ok { stderr = string(exitErr.Stderr) }
			return nil, fmt.Errorf("erro no postgres: %v - %s", err, stderr)
		}
		linhas := strings.Split(strings.TrimSpace(string(out)), "\n")
		for _, l := range linhas {
			if strings.TrimSpace(l) == "" { continue }
			parts := strings.Split(l, "|")
			if len(parts) >= 3 {
				lista = append(lista, BancoDetalhado{
					Nome: parts[0], Charset: parts[1], Tamanho: parts[2],
				})
			}
		}

	case "redis":
		// Redis tem 16 bancos, mas não tem charset nem tabelas.
		// Para mostrar algo, podemos apenas listar os nomes.
		for i := 0; i < 16; i++ {
			lista = append(lista, BancoDetalhado{
				Nome: fmt.Sprintf("db%d", i),
				Charset: "N/A",
				Tabelas: 0,
				Tamanho: "N/A",
			})
		}

	case "mongodb":
		// MongoDB exigiria autenticação via driver. Para simplificar, retornamos vazio.
		return lista, nil

	default: // mysql, mariadb
		query := `SELECT SCHEMA_NAME, DEFAULT_CHARACTER_SET_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME NOT IN ('information_schema', 'performance_schema', 'mysql', 'sys');`
		cmd := exec.Command("mysql", "-u", "root", "-N", "-e", query)
		out, err := cmd.Output()
		if err != nil {
			var stderr string
			if exitErr, ok := err.(*exec.ExitError); ok { stderr = string(exitErr.Stderr) }
			return nil, fmt.Errorf("erro no mysql: %v - %s", err, stderr)
		}

		linhas := strings.Split(strings.TrimSpace(string(out)), "\n")
		for _, l := range linhas {
			if strings.TrimSpace(l) == "" { continue }
			parts := strings.Split(l, "\t")
			if len(parts) >= 2 {
				dbNome := parts[0]
				charset := parts[1]

				queryTabelas := fmt.Sprintf("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = '%s';", dbNome)
				outTabelas, _ := exec.Command("mysql", "-u", "root", "-N", "-e", queryTabelas).Output()
				tabelas := parseInt(strings.TrimSpace(string(outTabelas)))

				queryTamanho := fmt.Sprintf("SELECT IFNULL(ROUND(SUM(data_length + index_length) / 1024 / 1024, 2), 0) FROM information_schema.tables WHERE table_schema = '%s';", dbNome)
				outTamanho, _ := exec.Command("mysql", "-u", "root", "-N", "-e", queryTamanho).Output()
				tamanho := strings.TrimSpace(string(outTamanho)) + " MB"

				lista = append(lista, BancoDetalhado{
					Nome: dbNome, Charset: charset, Tabelas: tabelas, Tamanho: tamanho,
				})
			}
		}
	}
	return lista, nil
}

func parseInt(s string) int {
	var n int
	fmt.Sscanf(s, "%d", &n)
	return n
}

func criarBanco(req RequisicaoBanco) error {
	if req.NomeDB == "" { return nil }
	if req.Tipo == "postgresql" {
		cmd := exec.Command("su", "-", "postgres", "-c", "createdb "+req.NomeDB)
		return cmd.Run()
	}
	if req.Tipo == "redis" || req.Tipo == "mongodb" {
		return fmt.Errorf("criação de banco não suportada para %s", req.Tipo)
	}
	sql := "CREATE DATABASE " + req.NomeDB
	if req.Charset != "" { sql += " CHARACTER SET " + req.Charset } else { sql += " CHARACTER SET utf8mb4" }
	if req.Collate != "" { sql += " COLLATE " + req.Collate } else { sql += " COLLATE utf8mb4_general_ci" }
	sql += ";"
	cmd := exec.Command("mysql", "-u", "root", "-e", sql)
	return cmd.Run()
}

func alterarBanco(req RequisicaoBanco) error {
	if req.NomeDB == "" || req.Charset == "" { return nil }
	if req.Tipo == "postgresql" || req.Tipo == "redis" || req.Tipo == "mongodb" {
		return fmt.Errorf("alteração de charset não suportada para %s", req.Tipo)
	}
	sql := fmt.Sprintf("ALTER DATABASE %s CHARACTER SET %s", req.NomeDB, req.Charset)
	if req.Collate != "" { sql += fmt.Sprintf(" COLLATE %s", req.Collate) }
	sql += ";"
	cmd := exec.Command("mysql", "-u", "root", "-e", sql)
	return cmd.Run()
}

func criarUsuario(req RequisicaoBanco) error {
	if req.Usuario == "" || req.Senha == "" || req.NomeDB == "" { return nil }
	if req.Tipo == "postgresql" {
		sqlUser := "CREATE USER " + req.Usuario + " WITH PASSWORD '" + req.Senha + "';"
		cmdUser := exec.Command("su", "-", "postgres", "-c", "psql -c \""+sqlUser+"\"")
		if err := cmdUser.Run(); err != nil { return err }
		sqlPerm := "GRANT " + req.Permissao + " ON DATABASE " + req.NomeDB + " TO " + req.Usuario + ";"
		cmdPerm := exec.Command("su", "-", "postgres", "-c", "psql -c \""+sqlPerm+"\"")
		return cmdPerm.Run()
	}
	if req.Tipo == "redis" || req.Tipo == "mongodb" {
		return fmt.Errorf("criação de usuário não suportada para %s via interface", req.Tipo)
	}
	host := req.Host
	if host == "" { host = "%" }
	sqlUser := "CREATE USER '" + req.Usuario + "'@'" + host + "' IDENTIFIED BY '" + req.Senha + "';"
	cmdUser := exec.Command("mysql", "-u", "root", "-e", sqlUser)
	if err := cmdUser.Run(); err != nil { return err }
	sqlPerm := "GRANT " + req.Permissao + " ON " + req.NomeDB + ".* TO '" + req.Usuario + "'@'" + host + "'; FLUSH PRIVILEGES;"
	cmdPerm := exec.Command("mysql", "-u", "root", "-e", sqlPerm)
	return cmdPerm.Run()
}

func apagarBanco(req RequisicaoBanco) error {
	if req.NomeDB == "" { return nil }
	if req.Tipo == "postgresql" {
		cmd := exec.Command("su", "-", "postgres", "-c", "dropdb "+req.NomeDB)
		return cmd.Run()
	}
	if req.Tipo == "redis" || req.Tipo == "mongodb" {
		return fmt.Errorf("exclusão de banco não suportada para %s", req.Tipo)
	}
	cmd := exec.Command("mysql", "-u", "root", "-e", "DROP DATABASE "+req.NomeDB+";")
	return cmd.Run()
}