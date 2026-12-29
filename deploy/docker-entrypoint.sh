#!/usr/bin/env bash
# Point d'entrée du conteneur VINO Vœux :
#  1. applique le schéma de la base (idempotent)
#  2. démarre l'application
set -euo pipefail

echo "▶ Application du schéma de la base de données…"
npx drizzle-kit push || echo "   ⚠ drizzle-kit push en échec : vérifiez DATABASE_URL."

echo "▶ Démarrage de VINO Vœux sur le port ${PORT:-3000}…"
exec npm run start
