package system

import (
	"strings"
	"sync"
	"time"
)

type itemCache struct {
	valor    any
	expiraEm time.Time
}

var (
	armazemCache = make(map[string]itemCache)
	cacheMutex   sync.RWMutex
)

// CacheObter retorna o valor armazenado se a chave existir e ainda não tiver expirado.
func CacheObter(chave string) (any, bool) {
	cacheMutex.RLock()
	item, existe := armazemCache[chave]
	cacheMutex.RUnlock()

	if !existe {
		return nil, false
	}

	if time.Now().After(item.expiraEm) {
		CacheRemover(chave)
		return nil, false
	}

	return item.valor, true
}

// CacheSalvar armazena um valor na memória com tempo de vida (TTL) definido.
func CacheSalvar(chave string, valor any, ttl time.Duration) {
	cacheMutex.Lock()
	armazemCache[chave] = itemCache{
		valor:    valor,
		expiraEm: time.Now().Add(ttl),
	}
	cacheMutex.Unlock()
}

// CacheRemover apaga uma chave específica do cache (útil após mutações/edições).
func CacheRemover(chave string) {
	cacheMutex.Lock()
	delete(armazemCache, chave)
	cacheMutex.Unlock()
}

// CacheLimparPrefixo remove todas as chaves que começam com um determinado prefixo (ex: "firewall:").
func CacheLimparPrefixo(prefixo string) {
	cacheMutex.Lock()
	for k := range armazemCache {
		if strings.HasPrefix(k, prefixo) {
			delete(armazemCache, k)
		}
	}
	cacheMutex.Unlock()
}
