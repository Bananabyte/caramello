#!/usr/bin/env bash
set -euo pipefail

USUARIO="${PARAM_USUARIO:-}"
SENHA="${PARAM_SENHA_SMB:-}"

if [[ -z "$USUARIO" || ! "$USUARIO" =~ ^[a-z_][a-z0-9_-]{0,31}$ ]]; then
  echo "Nome de usuário Linux inválido." >&2
  exit 1
fi

if [[ ${#SENHA} -lt 4 ]]; then
  echo "A senha Samba deve ter no mínimo 4 caracteres." >&2
  exit 1
fi

if ! id "$USUARIO" >/dev/null 2>&1; then
  echo "O usuário '$USUARIO' não existe no sistema Linux. Crie-o primeiro." >&2
  exit 1
fi

printf '%s\n%s\n' "$SENHA" "$SENHA" | smbpasswd -s -a "$USUARIO" >/dev/null
smbpasswd -e "$USUARIO" >/dev/null

echo "Usuário Samba '$USUARIO' ativado e senha atualizada."
