#!/usr/bin/env bash
# ============================================================
#  VINO Vœux — sauvegarde (base de données + médias importés)
#  Usage :  bash scripts/backup.sh
#  Cron  :  0 2 * * * /var/www/vino-voeux/scripts/backup.sh >> /var/log/vino-voeux/backup.log 2>&1
# ============================================================
set -euo pipefail

cd "$(dirname "$0")/.."
ROOT="$(pwd)"
STAMP="$(date +%Y-%m-%d_%H%M%S)"
DEST="${BACKUP_DIR:-$ROOT/backups}"
KEEP="${BACKUP_KEEP:-14}"

mkdir -p "$DEST"

# Charge DATABASE_URL depuis .env si la variable n'est pas déjà définie
if [ -z "${DATABASE_URL:-}" ] && [ -f .env ]; then
  DATABASE_URL="$(grep -E '^DATABASE_URL=' .env | head -1 | cut -d= -f2- | tr -d '"')"
  export DATABASE_URL
fi
[ -n "${DATABASE_URL:-}" ] || { echo "✘ DATABASE_URL introuvable"; exit 1; }

echo "▶ Sauvegarde de la base de données…"
pg_dump "$DATABASE_URL" -Fc -f "$DEST/vino-voeux-db-$STAMP.dump"
echo "  ✔ $DEST/vino-voeux-db-$STAMP.dump"

echo "▶ Sauvegarde des médias importés (dossier uploads/)…"
if [ -d uploads ]; then
  tar -czf "$DEST/vino-voeux-uploads-$STAMP.tar.gz" uploads
  echo "  ✔ $DEST/vino-voeux-uploads-$STAMP.tar.gz"
else
  echo "  (aucun dossier uploads : rien à sauvegarder)"
fi

echo "▶ Sauvegarde de la configuration et du logo…"
tar -czf "$DEST/vino-voeux-config-$STAMP.tar.gz" \
  .env public/branding 2>/dev/null || true
echo "  ✔ $DEST/vino-voeux-config-$STAMP.tar.gz"

echo "▶ Rotation : conservation des $KEEP dernières sauvegardes…"
ls -1t "$DEST"/vino-voeux-db-*.dump 2>/dev/null | tail -n +$((KEEP + 1)) | xargs -r rm -f
ls -1t "$DEST"/vino-voeux-uploads-*.tar.gz 2>/dev/null | tail -n +$((KEEP + 1)) | xargs -r rm -f
ls -1t "$DEST"/vino-voeux-config-*.tar.gz 2>/dev/null | tail -n +$((KEEP + 1)) | xargs -r rm -f

echo "✔ Sauvegarde terminée. Pensez à copier $DEST hors du serveur."
echo "  Restauration base :  pg_restore -d \"\$DATABASE_URL\" --clean $DEST/vino-voeux-db-$STAMP.dump"
echo "  Restauration médias : tar -xzf $DEST/vino-voeux-uploads-$STAMP.tar.gz -C $ROOT"
