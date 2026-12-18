package system

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"meu-painel/config"
	"net/http"
	"os"
	"strings"
	"time"
)

const fleetStatePath = "/etc/caramello/fleet-agent.json"

type fleetState struct {
	PendingToken *struct {
		Hash      string `json:"hash"`
		ExpiresAt int64  `json:"expires_at"`
	} `json:"pending_token,omitempty"`
	PairedHubs []pairedHubRecord `json:"paired_hubs"`
}

type pairedHubRecord struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	IP       string `json:"ip"`
	KeyHash  string `json:"key_hash"`
	PairedAt string `json:"paired_at"`
}

func RegistrarRotasFleet(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/fleet/pair", handleFleetPair)
}

func handleFleetPair(w http.ResponseWriter, r *http.Request) {
	ip := config.ExtrairIP(r)
	if bloqueado, restante := config.IPBloqueado(ip); bloqueado {
		writeFleetJSON(w, http.StatusTooManyRequests, map[string]any{"ok": false, "error": fmt.Sprintf("Too many attempts. Retry in %s.", restante)})
		return
	}

	var req struct {
		Token   string `json:"token"`
		HubID   string `json:"hub_id"`
		HubName string `json:"hub_name"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&req); err != nil {
		writeFleetJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "error": "invalid payload"})
		return
	}
	req.Token = strings.TrimSpace(req.Token)
	req.HubID = strings.TrimSpace(req.HubID)
	req.HubName = strings.TrimSpace(req.HubName)
	if len(req.Token) < 16 || req.HubID == "" {
		writeFleetJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "error": "missing token or hub_id"})
		return
	}

	raw, err := os.ReadFile(fleetStatePath)
	if err != nil {
		writeFleetJSON(w, http.StatusForbidden, map[string]any{"ok": false, "error": "fleet-agent is not initialized"})
		return
	}
	var st fleetState
	if err := json.Unmarshal(raw, &st); err != nil || st.PendingToken == nil {
		config.RegistrarFalhaLogin(ip)
		RegistrarAuditoria(ip, "FLEET", "PAIR_FALHA", fmt.Sprintf("Tentativa de pareamento sem token ativo (hub=%s)", req.HubID))
		writeFleetJSON(w, http.StatusForbidden, map[string]any{"ok": false, "error": "no active pairing token"})
		return
	}
	if time.Now().Unix() > st.PendingToken.ExpiresAt {
		st.PendingToken = nil
		_ = saveFleetState(st)
		config.RegistrarFalhaLogin(ip)
		RegistrarAuditoria(ip, "FLEET", "PAIR_EXPIRADO", fmt.Sprintf("Token expirado utilizado por hub=%s", req.HubID))
		writeFleetJSON(w, http.StatusForbidden, map[string]any{"ok": false, "error": "pairing token expired"})
		return
	}

	sum := sha256.Sum256([]byte(req.Token))
	providedHash := hex.EncodeToString(sum[:])
	if subtle.ConstantTimeCompare([]byte(providedHash), []byte(st.PendingToken.Hash)) != 1 {
		config.RegistrarFalhaLogin(ip)
		RegistrarAuditoria(ip, "FLEET", "PAIR_INVALIDO", fmt.Sprintf("Token inválido fornecido por hub=%s", req.HubID))
		writeFleetJSON(w, http.StatusUnauthorized, map[string]any{"ok": false, "error": "invalid pairing token"})
		return
	}

	config.LimparFalhasLogin(ip)
	keyBytes := make([]byte, 32)
	_, _ = rand.Read(keyBytes)
	clusterKey := hex.EncodeToString(keyBytes)
	keySum := sha256.Sum256([]byte(clusterKey))

	if req.HubName == "" {
		req.HubName = req.HubID
	}

	filtered := st.PairedHubs[:0]
	for _, h := range st.PairedHubs {
		if h.ID != req.HubID {
			filtered = append(filtered, h)
		}
	}
	filtered = append(filtered, pairedHubRecord{
		ID:       req.HubID,
		Name:     req.HubName,
		IP:       ip,
		KeyHash:  hex.EncodeToString(keySum[:]),
		PairedAt: time.Now().Format("2006-01-02 15:04"),
	})
	st.PairedHubs = filtered
	st.PendingToken = nil

	if err := saveFleetState(st); err != nil {
		writeFleetJSON(w, http.StatusInternalServerError, map[string]any{"ok": false, "error": "failed to save pairing"})
		return
	}

	RegistrarAuditoria(ip, "FLEET", "PAIR_SUCESSO", fmt.Sprintf("Hub '%s' (%s) pareado com sucesso", req.HubName, req.HubID))
	writeFleetJSON(w, http.StatusOK, map[string]any{"ok": true, "cluster_key": clusterKey})
}

func saveFleetState(st fleetState) error {
	data, err := json.MarshalIndent(st, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(fleetStatePath, data, 0o600)
}

func writeFleetJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}
