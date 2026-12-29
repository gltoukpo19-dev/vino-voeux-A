#!/usr/bin/env bash
# ============================================================
#  VINO Vœux — script de mise en ligne étape par étape
#  Ministère VINO-ESVI · auteur : Guy Landry Toukpo-Berger
#
#  Usage :  bash scripts/deploy.sh
#  Options :  --skip-install   ne pas réinstaller les dépendances
#             --skip-build     ne pas reconstruire l'application
#             --no-pm2         ne pas (re)démarrer PM2
# ============================================================
set -euo pipefail

cd "$(dirname "$0")/.."
ROOT="$(pwd)"
PORT="${PORT:-3000}"
SKIP_INSTALL=0
SKIP_BUILD=0
USE_PM2=1

for arg in "$@"; do
  case "$arg" in
    --skip-install) SKIP_INSTALL=1 ;;
    --skip-build)   SKIP_BUILD=1 ;;
    --no-pm2)       USE_PM2=0 ;;
  esac
done

step() { printf "\n\033[1;33m▶ ÉTAPE %s — %s\033[0m\n" "$1" "$2"; }
ok()   { printf "   \033[1;32m✔\033[0m %s\n" "$1"; }
ko()   { printf "   \033[1;31m✘\033[0m %s\n" "$1"; exit 1; }

echo "=============================================================="
echo " VINO Vœux — mise en ligne"
echo " Dossier : $ROOT"
echo "=============================================================="

# ---------------------------------------------------------------- 1
step 1 "Vérification de l'environnement"
command -v node >/dev/null 2>&1 || ko "Node.js est introuvable (installez Node 20+)."
command -v npm  >/dev/null 2>&1 || ko "npm est introuvable."
ok "Node $(node -v) · npm $(npm -v)"
if command -v psql >/dev/null 2>&1; then ok "psql $(psql --version | awk '{print $3}')"; else echo "   (psql absent : la base doit être accessible via DATABASE_URL)"; fi

# ---------------------------------------------------------------- 2
step 2 "Récupération du code"
if [ -d .git ]; then
  git pull --ff-only || ko "git pull en échec : résolvez les conflits puis relancez."
  ok "Code à jour ($(git rev-parse --short HEAD))"
else
  echo "   (dépôt git absent : déploiement par copie de fichiers)"
fi

# ---------------------------------------------------------------- 3
step 3 "Fichier de configuration .env"
if [ ! -f .env ]; then
  cp .env.example .env
  ko ".env créé à partir du modèle : renseignez DATABASE_URL, AUTH_SECRET, ADMIN_PASSWORD et NEXT_PUBLIC_APP_URL, puis relancez."
fi
for key in DATABASE_URL AUTH_SECRET ADMIN_EMAIL ADMIN_PASSWORD; do
  grep -q "^${key}=" .env || ko "Variable manquante dans .env : ${key}"
done
if grep -q "^AUTH_SECRET=$" .env; then
  ko "AUTH_SECRET est vide : générez-le avec 'openssl rand -hex 32'."
fi
if [ "$SKIP_BUILD" -eq 0 ] && grep -q "^NEXT_PUBLIC_APP_URL=http://localhost" .env; then
  echo "   ⚠ NEXT_PUBLIC_APP_URL pointe vers localhost : les liens WhatsApp seraient inutilisables en ligne."
fi
ok ".env complet"

# ---------------------------------------------------------------- 4
step 4 "Dépendances npm"
if [ "$SKIP_INSTALL" -eq 1 ]; then
  echo "   (ignoré : --skip-install)"
else
  if [ -f package-lock.json ]; then npm ci; else npm install; fi
  ok "Dépendances installées"
fi

# ---------------------------------------------------------------- 5
step 5 "Schéma de la base de données"
mkdir -p uploads logs backups
npx drizzle-kit push || ko "drizzle-kit push en échec : vérifiez DATABASE_URL et l'accès PostgreSQL."
ok "Tables créées / à jour · dossiers uploads, logs, backups prêts"

# ---------------------------------------------------------------- 6
step 6 "Construction de l'application"
if [ "$SKIP_BUILD" -eq 1 ]; then
  echo "   (ignoré : --skip-build)"
else
  NODE_ENV=production npm run build || ko "Build en échec : consultez la sortie ci-dessus."
  ok "Build terminé (.next)"
fi

# ---------------------------------------------------------------- 7
step 7 "Démarrage du service"
if [ "$USE_PM2" -eq 0 ]; then
  echo "   (ignoré : --no-pm2) Démarrez manuellement avec 'npm run start' ou systemd."
elif command -v pm2 >/dev/null 2>&1; then
  if pm2 describe vino-voeux >/dev/null 2>&1; then
    pm2 restart ecosystem.config.cjs --update-env
  else
    pm2 start ecosystem.config.cjs --env production
  fi
  pm2 save >/dev/null
  ok "PM2 : application 'vino-voeux' démarrée (port $PORT)"
else
  echo "   ⚠ PM2 absent. Installez-le (npm i -g pm2) ou utilisez deploy/vino-voeux.service (systemd)."
fi

# ---------------------------------------------------------------- 8
step 8 "Contrôle de santé"
sleep 4
for i in 1 2 3 4 5; do
  if curl -fsS "http://127.0.0.1:${PORT}/api/health" >/dev/null 2>&1; then
    ok "/api/health répond : la base de données est joignable"
    break
  fi
  [ "$i" = 5 ] && ko "Le service ne répond pas sur le port $PORT (voir logs/vino-voeux-error.log)"
  sleep 3
done

# ---------------------------------------------------------------- 9
step 9 "Fin de la mise en ligne — reste à faire"
cat <<'EOF'
   1. HTTPS : sudo certbot --nginx -d votre-domaine (voir deploy/nginx-vino-voeux.conf)
   2. Logo officiel : /admin → Paramètres → « Logo officiel du ministère » (voir /guide, section 7)
   3. Connexion : /admin/login — puis changez le mot de passe (Paramètres → Sécurité)
   4. Sauvegarde automatique : crontab -e → 0 2 * * * /chemin/vers/scripts/backup.sh
   5. Test de bout en bout : créer une campagne, importer 2 destinataires,
      ouvrir un lien sur un téléphone, vérifier la musique et la statistique de consultation.

   Documentation complète dans l'application : /guide
EOF
ok "Déploiement terminé"
