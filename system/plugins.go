package system

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
)

const DiretorioPluginsExternos = "plugins/cards"

// ManifestoCard define os metadados e permissões declaradas de um card (nativo ou plugin).
type ManifestoCard struct {
	ID           string   `json:"id"`
	Nome         string   `json:"nome"`
	Descricao    string   `json:"descricao"`
	Icone        string   `json:"icone"`
	Grupo        string   `json:"grupo"` // "metricas" ou "infra"
	AtivoPadrao  bool     `json:"ativo_padrao"`
	OrdemPadrao  int      `json:"ordem_padrao"`
	Scripts         []string `json:"scripts,omitempty"`
	TimeoutSegundos int      `json:"timeout_segundos,omitempty"`
	Dependencias []string `json:"dependencias,omitempty"`
	Nativo       bool     `json:"nativo"`
}

var (
	fsNativos    fs.FS
	catalogo     = make(map[string]ManifestoCard)
	pluginsMutex sync.RWMutex
	regexIDCard  = regexp.MustCompile(`^[a-z0-9][a-z0-9\-]{1,30}$`)
)

// InicializarCatalogo registra o sistema de arquivos embutido dos cards nativos e varre todos os manifestos.
func InicializarCatalogo(embedCards fs.FS) error {
	fsNativos = embedCards
	if err := RecarregarCatalogo(); err != nil {
		return err
	}
	return InicializarIntegridade()
}

// RecarregarCatalogo relê todos os manifest.json (nativos embutidos e plugins em disco).
func RecarregarCatalogo() error {
	novoCatalogo := make(map[string]ManifestoCard)

	// 1. Ler cards nativos embutidos (home/cards/*/manifest.json)
	if fsNativos != nil {
		entradas, err := fs.ReadDir(fsNativos, "home/cards")
		if err == nil {
			for _, ent := range entradas {
				if !ent.IsDir() {
					continue
				}
				caminhoManifest := filepath.ToSlash(filepath.Join("home/cards", ent.Name(), "manifest.json"))
				dados, err := fs.ReadFile(fsNativos, caminhoManifest)
				if err != nil {
					continue
				}
				var m ManifestoCard
				if err := json.Unmarshal(dados, &m); err == nil && m.ID != "" {
					m.Nativo = true
					if m.Grupo == "" {
						m.Grupo = "infra"
					}
					novoCatalogo[m.ID] = m
				}
			}
		}
	}

	// 2. Ler plugins em disco (plugins/cards/*/manifest.json)
	_ = os.MkdirAll(DiretorioPluginsExternos, 0750)
	entradasExternas, err := os.ReadDir(DiretorioPluginsExternos)
	if err == nil {
		for _, ent := range entradasExternas {
			if !ent.IsDir() {
				continue
			}
			caminhoManifest := filepath.Join(DiretorioPluginsExternos, ent.Name(), "manifest.json")
			dados, err := os.ReadFile(caminhoManifest)
			if err != nil {
				continue
			}
			var m ManifestoCard
			if err := json.Unmarshal(dados, &m); err == nil && m.ID != "" {
				// Impede que um plugin externo mascare um card nativo do núcleo
				if existente, conflito := novoCatalogo[m.ID]; conflito && existente.Nativo {
					continue
				}
				m.Nativo = false
				if m.Grupo == "" {
					m.Grupo = "infra"
				}
				novoCatalogo[m.ID] = m
			}
		}
	}

	pluginsMutex.Lock()
	catalogo = novoCatalogo
	pluginsMutex.Unlock()

	return nil
}

// ListarCards retorna todos os cards descobertos ordenados por OrdemPadrao e Nome.
func ListarCards() []ManifestoCard {
	pluginsMutex.RLock()
	lista := make([]ManifestoCard, 0, len(catalogo))
	for _, m := range catalogo {
		lista = append(lista, m)
	}
	pluginsMutex.RUnlock()

	sort.Slice(lista, func(i, j int) bool {
		if lista[i].OrdemPadrao == lista[j].OrdemPadrao {
			return lista[i].Nome < lista[j].Nome
		}
		return lista[i].OrdemPadrao < lista[j].OrdemPadrao
	})

	return lista
}

// ObterManifesto busca os metadados de um card específico pelo ID.
func ObterManifesto(id string) (ManifestoCard, bool) {
	pluginsMutex.RLock()
	defer pluginsMutex.RUnlock()
	m, ok := catalogo[id]
	return m, ok
}

// InstalarPluginZip extrai e valida um pacote .zip de plugin com proteção contra Zip Slip,
// blindagem de permissões (root:root 0750) e registro criptográfico AES-256-GCM.
func InstalarPluginZip(conteudoZip []byte) (*ManifestoCard, error) {
	leitorZip, err := zip.NewReader(bytes.NewReader(conteudoZip), int64(len(conteudoZip)))
	if err != nil {
		return nil, fmt.Errorf("arquivo ZIP inválido ou corrompido: %w", err)
	}

	// Localizar manifest.json (pode estar na raiz do zip ou dentro de uma subpasta única)
	var dadosManifest []byte
	prefixoRaiz := ""

	for _, f := range leitorZip.File {
		nomeLimpo := filepath.ToSlash(filepath.Clean(f.Name))
		if strings.Contains(nomeLimpo, "..") {
			return nil, fmt.Errorf("arquivo ZIP rejeitado: caminho suspeito detectado (%s)", f.Name)
		}
		if nomeLimpo == "manifest.json" {
			dadosManifest, err = lerArquivoZip(f, 512*1024)
			if err != nil {
				return nil, err
			}
			prefixoRaiz = ""
			break
		}
		partes := strings.Split(nomeLimpo, "/")
		if len(partes) == 2 && partes[1] == "manifest.json" {
			dadosManifest, err = lerArquivoZip(f, 512*1024)
			if err != nil {
				return nil, err
			}
			prefixoRaiz = partes[0] + "/"
			break
		}
	}

	if len(dadosManifest) == 0 {
		return nil, fmt.Errorf("o pacote ZIP não contém um manifest.json válido na raiz")
	}

	var manifesto ManifestoCard
	if err := json.Unmarshal(dadosManifest, &manifesto); err != nil {
		return nil, fmt.Errorf("erro de sintaxe no manifest.json: %w", err)
	}

	if !regexIDCard.MatchString(manifesto.ID) {
		return nil, fmt.Errorf("ID de plugin inválido (%q): use apenas letras minúsculas, números e hífen (2 a 31 caracteres)", manifesto.ID)
	}

	if existente, existe := ObterManifesto(manifesto.ID); existe && existente.Nativo {
		return nil, fmt.Errorf("não é permitido substituir o card nativo %q", manifesto.ID)
	}

	// Extrair para diretório temporário antes de promover
	dirTemp, err := os.MkdirTemp("", "meu-painel-plugin-*")
	if err != nil {
		return nil, fmt.Errorf("falha ao criar diretório temporário: %w", err)
	}
	defer os.RemoveAll(dirTemp)

	for _, f := range leitorZip.File {
		nomeNorm := filepath.ToSlash(filepath.Clean(f.Name))
		if prefixoRaiz != "" {
			if !strings.HasPrefix(nomeNorm, prefixoRaiz) {
				continue
			}
			nomeNorm = strings.TrimPrefix(nomeNorm, prefixoRaiz)
		}
		if nomeNorm == "" || nomeNorm == "." {
			continue
		}

		// Bloqueio rigoroso contra Zip Slip
		destino := filepath.Join(dirTemp, filepath.FromSlash(nomeNorm))
		if !strings.HasPrefix(destino, filepath.Clean(dirTemp)+string(os.PathSeparator)) {
			return nil, fmt.Errorf("tentativa de Zip Slip bloqueada: %s", f.Name)
		}

		if f.FileInfo().IsDir() {
			if err := os.MkdirAll(destino, 0750); err != nil {
				return nil, err
			}
			continue
		}

		// Bloqueia arquivos compilados ou binários suspeitos dentro de plugins leves
		ext := strings.ToLower(filepath.Ext(destino))
		if ext == ".go" || ext == ".so" || ext == ".exe" {
			return nil, fmt.Errorf("arquivo não permitido em plugin (%s): plugins devem conter apenas HTML, CSS, JS e scripts", filepath.Base(destino))
		}

		if err := os.MkdirAll(filepath.Dir(destino), 0750); err != nil {
			return nil, err
		}

		dadosArquivo, err := lerArquivoZip(f, 10*1024*1024) // Limite de 10 MB por arquivo
		if err != nil {
			return nil, err
		}

		perm := os.FileMode(0640)
		if strings.HasPrefix(nomeNorm, "scripts/") || ext == ".sh" {
			perm = 0750
		}

		if err := os.WriteFile(destino, dadosArquivo, perm); err != nil {
			return nil, err
		}
	}

	// Validar presença dos arquivos mínimos do card
	htmlEsperado := filepath.Join(dirTemp, manifesto.ID+".html")
	if _, err := os.Stat(htmlEsperado); err != nil {
		return nil, fmt.Errorf("arquivo obrigatório ausente no pacote: %s.html", manifesto.ID)
	}

	// Mover para o diretório oficial de plugins
	destinoFinal := filepath.Join(DiretorioPluginsExternos, manifesto.ID)
	_ = os.RemoveAll(destinoFinal)
	if err := copiarDiretorio(dirTemp, destinoFinal); err != nil {
		return nil, fmt.Errorf("falha ao instalar plugin em %s: %w", destinoFinal, err)
	}

	// Calcula hashes SHA-256, ajusta permissões (root:root 0750) e atualiza o cofre AES-256-GCM
	if err := RegistrarIntegridadePlugin(manifesto.ID, manifesto.Scripts); err != nil {
		_ = os.RemoveAll(destinoFinal)
		return nil, fmt.Errorf("falha ao registrar integridade criptográfica do plugin: %w", err)
	}

	manifesto.Nativo = false
	if err := RecarregarCatalogo(); err != nil {
		return nil, err
	}

	return &manifesto, nil
}

// RemoverPlugin desinstala um plugin externo do disco, remove suas assinaturas do cofre e atualiza o catálogo.
func RemoverPlugin(id string) error {
	if !regexIDCard.MatchString(id) {
		return fmt.Errorf("ID de plugin inválido")
	}

	manifesto, existe := ObterManifesto(id)
	if !existe {
		return fmt.Errorf("plugin %q não encontrado", id)
	}
	if manifesto.Nativo {
		return fmt.Errorf("cards nativos do núcleo não podem ser removidos")
	}

	caminho := filepath.Join(DiretorioPluginsExternos, id)
	if err := os.RemoveAll(caminho); err != nil {
		return fmt.Errorf("falha ao remover diretório do plugin: %w", err)
	}

	_ = RemoverIntegridadePlugin(id)
	CacheLimparPrefixo("script:" + id + ":")
	return RecarregarCatalogo()
}

func lerArquivoZip(f *zip.File, limiteBytes int64) ([]byte, error) {
	rc, err := f.Open()
	if err != nil {
		return nil, err
	}
	defer rc.Close()

	lr := io.LimitReader(rc, limiteBytes+1)
	dados, err := io.ReadAll(lr)
	if err != nil {
		return nil, err
	}
	if int64(len(dados)) > limiteBytes {
		return nil, fmt.Errorf("arquivo %s excede o tamanho máximo permitido", f.Name)
	}
	return dados, nil
}

func copiarDiretorio(origem, destino string) error {
	return filepath.WalkDir(origem, func(caminho string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		rel, err := filepath.Rel(origem, caminho)
		if err != nil {
			return err
		}
		alvo := filepath.Join(destino, rel)
		if d.IsDir() {
			return os.MkdirAll(alvo, 0750)
		}
		info, err := d.Info()
		if err != nil {
			return err
		}
		dados, err := os.ReadFile(caminho)
		if err != nil {
			return err
		}
		return os.WriteFile(alvo, dados, info.Mode())
	})
}
