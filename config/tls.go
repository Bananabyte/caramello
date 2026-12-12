package config

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/pem"
	"fmt"
	"math/big"
	"net"
	"os"
	"time"
)

const (
	ArquivoCert = "cert.pem"
	ArquivoKey  = "key.pem"
)

// GarantirCertificados verifica se cert.pem e key.pem existem.
// Caso não existam, gera um par ECDSA P-256 autoassinado com permissão 0600 na chave.
func GarantirCertificados() error {
	if arquivoExiste(ArquivoCert) && arquivoExiste(ArquivoKey) {
		// Garante permissão restrita na chave privada existente
		_ = os.Chmod(ArquivoKey, 0600)
		return nil
	}

	chavePrivada, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		return fmt.Errorf("falha ao gerar chave privada ECDSA: %w", err)
	}

	limiteSerial := new(big.Int).Lsh(big.NewInt(1), 128)
	numeroSerial, err := rand.Int(rand.Reader, limiteSerial)
	if err != nil {
		return fmt.Errorf("falha ao gerar número serial: %w", err)
	}

	hostname, err := os.Hostname()
	if err != nil || hostname == "" {
		hostname = "meu-painel.local"
	}

	template := x509.Certificate{
		SerialNumber: numeroSerial,
		Subject: pkix.Name{
			Organization: []string{"Meu Painel Server"},
			CommonName:   hostname,
		},
		NotBefore:             time.Now().Add(-1 * time.Hour),
		NotAfter:              time.Now().Add(10 * 365 * 24 * time.Hour),
		KeyUsage:              x509.KeyUsageKeyEncipherment | x509.KeyUsageDigitalSignature,
		ExtKeyUsage:           []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth},
		BasicConstraintsValid: true,
		DNSNames:              []string{"localhost", hostname},
		IPAddresses:           obterIPsLocais(),
	}

	derBytes, err := x509.CreateCertificate(rand.Reader, &template, &template, &chavePrivada.PublicKey, chavePrivada)
	if err != nil {
		return fmt.Errorf("falha ao criar certificado x509: %w", err)
	}

	certOut, err := os.OpenFile(ArquivoCert, os.O_WRONLY|os.O_CREATE|os.O_TRUNC, 0644)
	if err != nil {
		return fmt.Errorf("falha ao salvar %s: %w", ArquivoCert, err)
	}
	defer certOut.Close()

	if err := pem.Encode(certOut, &pem.Block{Type: "CERTIFICATE", Bytes: derBytes}); err != nil {
		return fmt.Errorf("falha ao codificar PEM do certificado: %w", err)
	}

	privBytes, err := x509.MarshalECPrivateKey(chavePrivada)
	if err != nil {
		return fmt.Errorf("falha ao serializar chave privada: %w", err)
	}

	keyOut, err := os.OpenFile(ArquivoKey, os.O_WRONLY|os.O_CREATE|os.O_TRUNC, 0600)
	if err != nil {
		return fmt.Errorf("falha ao salvar %s: %w", ArquivoKey, err)
	}
	defer keyOut.Close()

	if err := pem.Encode(keyOut, &pem.Block{Type: "EC PRIVATE KEY", Bytes: privBytes}); err != nil {
		return fmt.Errorf("falha ao codificar PEM da chave privada: %w", err)
	}

	return nil
}

func arquivoExiste(caminho string) bool {
	info, err := os.Stat(caminho)
	return err == nil && !info.IsDir()
}

func obterIPsLocais() []net.IP {
	ips := []net.IP{net.ParseIP("127.0.0.1"), net.ParseIP("::1")}
	addrs, err := net.InterfaceAddrs()
	if err != nil {
		return ips
	}
	for _, addr := range addrs {
		if ipNet, ok := addr.(*net.IPNet); ok && !ipNet.IP.IsLoopback() {
			ips = append(ips, ipNet.IP)
		}
	}
	return ips
}
