package system

import (
	"bytes"
	"context"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

const (
	TimeoutScriptPadrao = 30 * time.Second
	TamanhoMaxLeitura   = 1024 * 1024 // 1 MB
)

var (
	regexNomeScript    = regexp.MustCompile(`^[a-zA-Z0-9_\-]+\.(sh|py)$`)
	regexChaveParam    = regexp.MustCompile(`^[A-Z0-9_]{1,32}$`)
	regexCaracteresMal = regexp.MustCompile("[\x00`$;|&><\n\r]")
	diretoriosLeitura  = []string{
		"/proc/",
		"/sys/",
		"/etc/samba/",
		"/etc/exports",
		"/etc/fstab",
		"/etc/os-release",
		"/etc/hostname",
		"/etc/resolv.conf",
		"/var/log/",
	}
	caminhosCriticosBloqueados = map[string]bool{
		"/":      true,
		"/boot":  true,
		"/etc":   true,
		"/var":   true,
		"/usr":   true,
		"/bin":   true,
		"/sbin":  true,
		"/lib":   true,
		"/lib64": true,
		"/root":  true,
	}
)

// ResultadoScript padroniza a resposta de execução de scripts dos plugins.
type ResultadoScript struct {
	OK        bool   `json:"ok"`
	Saida     string `json:"saida"`
	Erro      string `json:"erro,omitempty"`
	CodigoRet int    `json:"codigo_ret"`
}

// caminhoDentroDeBase verifica se alvo está dentro de base (com separador normalizado).
func caminhoDentroDeBase(base, alvo string) bool {
	baseLimpa := filepath.Clean(base)
	alvoLimpo := filepath.Clean(alvo)
	return alvoLimpo == baseLimpa || strings.HasPrefix(alvoLimpo, baseLimpa+string(os.PathSeparator))
}

// ExecutarScriptPlugin executa um script declarado no manifest.json de um plugin,
// validando sua integridade criptográfica (SHA-256) e injetando parâmetros higienizados.
func ExecutarScriptPlugin(ip, cardID, nomeScript string, params map[string]string) (*ResultadoScript, error) {
	manifesto, existe := ObterManifesto(cardID)
	if !existe {
		return nil, fmt.Errorf("card %q não encontrado", cardID)
	}

	if !regexNomeScript.MatchString(nomeScript) {
		return nil, fmt.Errorf("nome de script inválido: %q", nomeScript)
	}

	// Verifica se o script está explicitamente autorizado no manifest.json do plugin
	autorizado := false
	for _, s := range manifesto.Scripts {
		if s == nomeScript {
			autorizado = true
			break
		}
	}
	if !autorizado {
		RegistrarAuditoria(ip, "SEGURANCA", "BLOQUEIO_SCRIPT", fmt.Sprintf("Tentativa de rodar script não declarado: %s/%s", cardID, nomeScript))
		return nil, fmt.Errorf("script %q não está declarado no manifest.json do card %q", nomeScript, cardID)
	}

	// Valida cardID e monta o caminho garantindo que não saia do diretório do plugin
	if !regexIDCard.MatchString(cardID) {
		return nil, fmt.Errorf("ID de card inválido: %q", cardID)
	}
	baseScripts := filepath.Join(DiretorioPluginsExternos, cardID, "scripts")
	caminhoScript, _ := filepath.Abs(filepath.Join(baseScripts, filepath.Base(nomeScript)))
	if !caminhoDentroDeBase(baseScripts, caminhoScript) {
		RegistrarAuditoria(ip, "SEGURANCA", "BLOQUEIO_CAMINHO", fmt.Sprintf("Caminho fora do diretório permitido: %s/%s", cardID, nomeScript))
		return nil, fmt.Errorf("caminho de script fora do diretório permitido")
	}

	info, err := os.Stat(caminhoScript)
	if err != nil || info.IsDir() {
		return nil, fmt.Errorf("arquivo de script não encontrado em %s", caminhoScript)
	}

	// Validação obrigatória de integridade (SHA-256 + dono root + chmod 0750)
	if err := ValidarIntegridadeScript(ip, cardID, nomeScript, caminhoScript); err != nil {
		return nil, err
	}

	// Ambiente mínimo e controlado (impede herança de variáveis sensíveis ou LD_PRELOAD)
	env := []string{
		"PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
		"LANG=C.UTF-8",
		"LC_ALL=C.UTF-8",
	}
	var resumoAudit []string

	for chave, valor := range params {
		chaveUpper := strings.ToUpper(strings.TrimSpace(chave))
		if !regexChaveParam.MatchString(chaveUpper) {
			return nil, fmt.Errorf("nome de parâmetro inválido: %q", chave)
		}

		if len(valor) > 512 {
			return nil, fmt.Errorf("parâmetro %q excede o limite de 512 caracteres", chave)
		}

		// Bloqueia metacaracteres de injeção de shell e bytes nulos
		if regexCaracteresMal.MatchString(valor) {
			RegistrarAuditoria(ip, "SEGURANCA", "BLOQUEIO_INJECTION", fmt.Sprintf("Caracteres suspeitos em %s/%s (%s)", cardID, nomeScript, chaveUpper))
			return nil, fmt.Errorf("parâmetro %q contém caracteres não permitidos", chave)
		}

		// Proteção contra manipulação acidental de pontos de montagem críticos do sistema
		valorLimpo := filepath.Clean(strings.TrimSpace(valor))
		if caminhosCriticosBloqueados[valorLimpo] {
			RegistrarAuditoria(ip, "SEGURANCA", "BLOQUEIO_CAMINHO_CRITICO", fmt.Sprintf("Alvo protegido %q em %s/%s", valorLimpo, cardID, nomeScript))
			return nil, fmt.Errorf("operação bloqueada: o caminho %q é protegido pelo sistema", valorLimpo)
		}

		env = append(env, fmt.Sprintf("PARAM_%s=%s", chaveUpper, valor))
		env = append(env, fmt.Sprintf("%s=%s", chaveUpper, valor))

		// Oculta senhas no log de auditoria
		if strings.Contains(chaveUpper, "SENHA") || strings.Contains(chaveUpper, "PASS") || strings.Contains(chaveUpper, "TOKEN") {
			resumoAudit = append(resumoAudit, chaveUpper+"=***")
		} else {
			resumoAudit = append(resumoAudit, fmt.Sprintf("%s=%q", chaveUpper, valor))
		}
	}

	timeoutExec := TimeoutScriptPadrao
	if manifesto.TimeoutSegundos > 0 && manifesto.TimeoutSegundos <= 300 {
		timeoutExec = time.Duration(manifesto.TimeoutSegundos) * time.Second
	}
	ctx, cancel := context.WithTimeout(context.Background(), timeoutExec)
	defer cancel()

	cmd := exec.CommandContext(ctx, caminhoScript)
	cmd.Dir = filepath.Join(DiretorioPluginsExternos, cardID)
	cmd.Env = env

	var stdout, stderr bytes.Buffer
	cmd.Stdout = &stdout
	cmd.Stderr = &stderr

	err = cmd.Run()
	codigoRet := 0
	if err != nil {
		if exitErr, ok := err.(*exec.ExitError); ok {
			codigoRet = exitErr.ExitCode()
		} else {
			codigoRet = -1
		}
	}

	// Registra auditoria para scripts que não sejam apenas de leitura
	if !strings.HasPrefix(nomeScript, "listar") && !strings.HasPrefix(nomeScript, "status") {
		RegistrarAuditoria(ip, "PLUGIN:"+cardID, nomeScript, strings.Join(resumoAudit, ", "))
	}

	res := &ResultadoScript{
		OK:        err == nil,
		Saida:     strings.TrimSpace(stdout.String()),
		Erro:      strings.TrimSpace(stderr.String()),
		CodigoRet: codigoRet,
	}

	if ctx.Err() == context.DeadlineExceeded {
		res.OK = false
		res.Erro = "tempo limite de execução excedido (30s)"
	}

	return res, nil
}

// LerArquivoPermitido lê arquivos apenas de caminhos autorizados na allowlist do sistema.
func LerArquivoPermitido(caminho string) (string, error) {
	limpo := filepath.Clean(caminho)
	if !strings.HasPrefix(limpo, "/") {
		return "", fmt.Errorf("caminho deve ser absoluto")
	}

	permitido := false
	for _, prefixo := range diretoriosLeitura {
		prefixoLimpo := filepath.Clean(prefixo)
		if limpo == prefixoLimpo || strings.HasPrefix(limpo, prefixoLimpo+string(os.PathSeparator)) {
			permitido = true
			break
		}
	}

	if !permitido {
		return "", fmt.Errorf("acesso negado: caminho %q fora da lista permitida", limpo)
	}

	info, err := os.Stat(limpo)
	if err != nil {
		return "", err
	}
	if info.IsDir() {
		return "", fmt.Errorf("o caminho informado é um diretório")
	}
	if info.Size() > TamanhoMaxLeitura {
		return "", fmt.Errorf("arquivo excede o limite de leitura (1 MB)")
	}

	dados, err := os.ReadFile(limpo)
	if err != nil {
		return "", err
	}

	return string(dados), nil
}
