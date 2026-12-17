package system

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"syscall"
)

const (
	DiretorioIntegridade = "/var/lib/meu-painel"
	ArquivoChaveCofre    = "/var/lib/meu-painel/.chave_integridade"
	ArquivoCofreHashes   = "/var/lib/meu-painel/integridade.enc"
)

type cofreIntegridade struct {
	Hashes map[string]string `json:"hashes"` // chave: "cardID/script.sh" -> valor: sha256 hex
}

var (
	integridadeMutex sync.RWMutex
	mapaHashes       = make(map[string]string)
	chaveMestre      []byte
)

// caminhoDentroDeBaseInteg verifica se alvo está dentro de base (com separador normalizado).
func caminhoDentroDeBaseInteg(base, alvo string) bool {
	baseLimpa := filepath.Clean(base)
	alvoLimpo := filepath.Clean(alvo)
	return alvoLimpo == baseLimpa || strings.HasPrefix(alvoLimpo, baseLimpa+string(os.PathSeparator))
}

// InicializarIntegridade carrega ou cria a chave AES-256 do servidor, lê o cofre criptografado
// e garante o baseline de integridade para os plugins existentes em disco.
func InicializarIntegridade() error {
	integridadeMutex.Lock()
	defer integridadeMutex.Unlock()

	dir := DiretorioIntegridade
	arqChave := ArquivoChaveCofre
	arqCofre := ArquivoCofreHashes

	if os.Geteuid() != 0 {
		dir = ".meu-painel-sec"
		arqChave = filepath.Join(dir, ".chave_integridade")
		arqCofre = filepath.Join(dir, "integridade.enc")
	}

	if err := os.MkdirAll(dir, 0700); err != nil {
		return fmt.Errorf("falha ao criar diretório de integridade: %w", err)
	}

	chave, err := carregarOuGerarChave(arqChave)
	if err != nil {
		return err
	}
	chaveMestre = chave

	if dadosEnc, err := os.ReadFile(arqCofre); err == nil && len(dadosEnc) > 0 {
		jsonPlano, err := descriptografarAESGCM(chaveMestre, dadosEnc)
		if err != nil {
			RegistrarAuditoria("sistema", "SEGURANCA", "COFRE_ADULTERADO", "Falha ao autenticar integridade.enc: "+err.Error())
			return fmt.Errorf("cofre de integridade corrompido ou adulterado: %w", err)
		}
		var cofre cofreIntegridade
		if err := json.Unmarshal(jsonPlano, &cofre); err == nil && cofre.Hashes != nil {
			mapaHashes = cofre.Hashes
		}
	}

	// Garante registro inicial dos plugins já presentes em disco no primeiro boot
	alterado := false
	for _, m := range ListarCards() {
		if m.Nativo {
			continue
		}
		if !regexIDCard.MatchString(m.ID) {
			continue
		}
		for _, script := range m.Scripts {
			if !regexNomeScript.MatchString(script) {
				continue
			}
			chaveItem := m.ID + "/" + script
			if _, existe := mapaHashes[chaveItem]; !existe {
				baseDir := filepath.Join(DiretorioPluginsExternos, m.ID, "scripts")
				caminho := filepath.Join(baseDir, filepath.Base(script))
				if !caminhoDentroDeBaseInteg(baseDir, caminho) {
					continue
				}
				if h, err := calcularSHA256Arquivo(caminho); err == nil {
					_ = blindarPermissoesScript(caminho)
					mapaHashes[chaveItem] = h
					alterado = true
				}
			}
		}
	}

	if alterado || len(mapaHashes) == 0 {
		return salvarCofreLocked(arqCofre)
	}
	return nil
}

// RegistrarIntegridadePlugin blinda permissões (root:root 0750) e grava o SHA-256 de todos os scripts no cofre AES-256-GCM.
func RegistrarIntegridadePlugin(cardID string, scripts []string) error {
	integridadeMutex.Lock()
	defer integridadeMutex.Unlock()

	if !regexIDCard.MatchString(cardID) {
		return fmt.Errorf("cardID inválido: %q", cardID)
	}

	prefixo := cardID + "/"
	for k := range mapaHashes {
		if len(k) >= len(prefixo) && k[:len(prefixo)] == prefixo {
			delete(mapaHashes, k)
		}
	}

	dirPlugin := filepath.Join(DiretorioPluginsExternos, cardID)
	_ = filepath.WalkDir(dirPlugin, func(caminho string, d os.DirEntry, err error) error {
		if err != nil {
			return nil
		}
		if os.Geteuid() == 0 {
			_ = os.Chown(caminho, 0, 0)
		}
		if d.IsDir() {
			_ = os.Chmod(caminho, 0750)
		} else {
			_ = os.Chmod(caminho, 0640)
		}
		return nil
	})

	for _, script := range scripts {
		if !regexNomeScript.MatchString(script) {
			continue
		}
		baseDir := filepath.Join(dirPlugin, "scripts")
		caminho := filepath.Join(baseDir, filepath.Base(script))
		if !caminhoDentroDeBaseInteg(baseDir, caminho) {
			continue
		}
		if _, err := os.Stat(caminho); err != nil {
			continue
		}
		if err := blindarPermissoesScript(caminho); err != nil {
			return err
		}
		h, err := calcularSHA256Arquivo(caminho)
		if err != nil {
			return fmt.Errorf("falha ao calcular SHA-256 de %s: %w", script, err)
		}
		mapaHashes[cardID+"/"+script] = h
	}

	arqCofre := ArquivoCofreHashes
	if os.Geteuid() != 0 {
		arqCofre = filepath.Join(".meu-painel-sec", "integridade.enc")
	}
	return salvarCofreLocked(arqCofre)
}

// RemoverIntegridadePlugin apaga os hashes de um plugin desinstalado e atualiza o cofre criptografado.
func RemoverIntegridadePlugin(cardID string) error {
	integridadeMutex.Lock()
	defer integridadeMutex.Unlock()

	if !regexIDCard.MatchString(cardID) {
		return fmt.Errorf("cardID inválido: %q", cardID)
	}

	prefixo := cardID + "/"
	for k := range mapaHashes {
		if len(k) >= len(prefixo) && k[:len(prefixo)] == prefixo {
			delete(mapaHashes, k)
		}
	}

	arqCofre := ArquivoCofreHashes
	if os.Geteuid() != 0 {
		arqCofre = filepath.Join(".meu-painel-sec", "integridade.enc")
	}
	return salvarCofreLocked(arqCofre)
}

// ValidarIntegridadeScript verifica dono root, permissões seguras (sem escrita para outros) e hash SHA-256 antes da execução.
func ValidarIntegridadeScript(ip, cardID, nomeScript, caminhoScript string) error {
	if !regexIDCard.MatchString(cardID) || !regexNomeScript.MatchString(nomeScript) {
		return fmt.Errorf("cardID ou nome de script inválido")
	}
	baseDir := filepath.Join(DiretorioPluginsExternos, cardID, "scripts")
	if !caminhoDentroDeBaseInteg(baseDir, caminhoScript) {
		return fmt.Errorf("caminho de script fora do diretório permitido")
	}

	info, err := os.Stat(caminhoScript)
	if err != nil {
		return fmt.Errorf("script inacessível: %w", err)
	}

	// 1. Verifica permissão de escrita para grupo/outros (bloqueia 0777 ou 0775)
	perm := info.Mode().Perm()
	if perm&0022 != 0 {
		RegistrarAuditoria(ip, "SEGURANCA", "PERMISSAO_INSEGURA", fmt.Sprintf("Script %s/%s com permissão aberta (%04o)", cardID, nomeScript, perm))
		return fmt.Errorf("execução bloqueada: permissões inseguras (%04o) em %s", perm, nomeScript)
	}

	// 2. Quando rodando como root, exige que o script pertença exclusivamente a root (UID 0)
	if os.Geteuid() == 0 {
		if stat, ok := info.Sys().(*syscall.Stat_t); ok && stat.Uid != 0 {
			RegistrarAuditoria(ip, "SEGURANCA", "DONO_INVALIDO", fmt.Sprintf("Script %s/%s pertence ao UID %d (esperado root)", cardID, nomeScript, stat.Uid))
			return fmt.Errorf("execução bloqueada: o script %s não pertence ao usuário root", nomeScript)
		}
	}

	// 3. Verifica hash SHA-256 contra o cofre criptografado AES-256-GCM
	chaveItem := cardID + "/" + nomeScript
	integridadeMutex.RLock()
	hashEsperado, registrado := mapaHashes[chaveItem]
	integridadeMutex.RUnlock()

	if !registrado || hashEsperado == "" {
		RegistrarAuditoria(ip, "SEGURANCA", "HASH_AUSENTE", fmt.Sprintf("Script sem registro de integridade: %s", chaveItem))
		return fmt.Errorf("execução bloqueada: script %q não possui assinatura de integridade registrada", nomeScript)
	}

	hashAtual, err := calcularSHA256Arquivo(caminhoScript)
	if err != nil {
		return fmt.Errorf("falha ao verificar integridade de %s: %w", nomeScript, err)
	}

	if hashAtual != hashEsperado {
		RegistrarAuditoria(ip, "SEGURANCA", "ADULTERACAO_DETECTADA", fmt.Sprintf("SHA-256 divergente em %s (esperado=%s..., atual=%s...)", chaveItem, hashEsperado[:12], hashAtual[:12]))
		return fmt.Errorf("ALERTA DE SEGURANÇA: o script %q foi modificado no disco após a instalação", nomeScript)
	}

	return nil
}

func blindarPermissoesScript(caminho string) error {
	if os.Geteuid() == 0 {
		if err := os.Chown(caminho, 0, 0); err != nil {
			return fmt.Errorf("falha ao definir dono root em %s: %w", caminho, err)
		}
	}
	if err := os.Chmod(caminho, 0750); err != nil {
		return fmt.Errorf("falha ao aplicar chmod 0750 em %s: %w", caminho, err)
	}
	return nil
}

func calcularSHA256Arquivo(caminho string) (string, error) {
	f, err := os.Open(caminho)
	if err != nil {
		return "", err
	}
	defer f.Close()

	h := sha256.New()
	if _, err := io.Copy(h, f); err != nil {
		return "", err
	}
	return hex.EncodeToString(h.Sum(nil)), nil
}

func carregarOuGerarChave(caminho string) ([]byte, error) {
	if dados, err := os.ReadFile(caminho); err == nil && len(dados) == 32 {
		return dados, nil
	}
	chave := make([]byte, 32) // AES-256
	if _, err := rand.Read(chave); err != nil {
		return nil, fmt.Errorf("falha ao gerar chave criptográfica: %w", err)
	}
	if err := os.WriteFile(caminho, chave, 0600); err != nil {
		return nil, fmt.Errorf("falha ao salvar chave mestra: %w", err)
	}
	return chave, nil
}

func salvarCofreLocked(caminho string) error {
	if len(chaveMestre) != 32 {
		return fmt.Errorf("chave mestra de integridade não inicializada")
	}
	jsonPlano, err := json.Marshal(cofreIntegridade{Hashes: mapaHashes})
	if err != nil {
		return err
	}
	dadosEnc, err := criptografarAESGCM(chaveMestre, jsonPlano)
	if err != nil {
		return err
	}
	return os.WriteFile(caminho, dadosEnc, 0600)
}

func criptografarAESGCM(chave, textoPlano []byte) ([]byte, error) {
	bloco, err := aes.NewCipher(chave)
	if err != nil {
		return nil, err
	}
	gcm, err := cipher.NewGCM(bloco)
	if err != nil {
		return nil, err
	}
	nonce := make([]byte, gcm.NonceSize())
	if _, err := io.ReadFull(rand.Reader, nonce); err != nil {
		return nil, err
	}
	return gcm.Seal(nonce, nonce, textoPlano, nil), nil
}

func descriptografarAESGCM(chave, dadosEnc []byte) ([]byte, error) {
	bloco, err := aes.NewCipher(chave)
	if err != nil {
		return nil, err
	}
	gcm, err := cipher.NewGCM(bloco)
	if err != nil {
		return nil, err
	}
	if len(dadosEnc) < gcm.NonceSize() {
		return nil, fmt.Errorf("dados criptografados curtos demais")
	}
	nonce, ciphertext := dadosEnc[:gcm.NonceSize()], dadosEnc[gcm.NonceSize():]
	return gcm.Open(nil, nonce, ciphertext, nil)
}
