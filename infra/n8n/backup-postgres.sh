#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

: "${BACKUP_AGE_RECIPIENT:?Configure a chave pública age de backup}"
: "${BACKUP_REMOTE:?Configure um destino remoto rclone para backup off-site}"

BACKUP_DIR="${BACKUP_DIR:-/var/backups/treinador-ruan-n8n}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
TARGET="$BACKUP_DIR/n8n-postgres-$STAMP.dump.age"
TEMP="$TARGET.tmp"

command -v docker >/dev/null
command -v age >/dev/null
command -v rclone >/dev/null
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
trap 'rm -f "$TEMP"' EXIT

docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc'   | age -r "$BACKUP_AGE_RECIPIENT" -o "$TEMP"

test -s "$TEMP"
chmod 600 "$TEMP"
mv "$TEMP" "$TARGET"

# A cópia remota é obrigatória: se falhar, o script retorna erro.
rclone copyto "$TARGET" "$BACKUP_REMOTE/$(basename "$TARGET")"

# Retenção local de 14 dias; a retenção remota deve ser definida no storage.
find "$BACKUP_DIR" -type f -name 'n8n-postgres-*.dump.age' -mtime +14 -delete
printf 'Backup criptografado e enviado: %s
' "$TARGET"
