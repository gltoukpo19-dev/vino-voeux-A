# Mise en ligne de VINO Vœux — procédure étape par étape

> Ministère VINO-ESVI · **Auteur et concepteur : Guy Landry Toukpo-Berger**
> Cette procédure est également disponible dans l'application : **`/guide`**, section « Mettre en ligne étape par étape ».

Objectif : publier VINO Vœux sur un serveur, en HTTPS, avec une base PostgreSQL, les médias
importés conservés sur disque, un démarrage automatique et des sauvegardes planifiées.

---

## Récapitulatif des 12 étapes

| # | Étape | Commande principale | Vérification |
| -- | -- | -- | -- |
| 1 | Préparer le serveur | `apt update && apt install -y nodejs npm postgresql nginx certbot imagemagick` | `node -v` ≥ 20 |
| 2 | Créer l'utilisateur et les dossiers | `useradd -m -s /bin/bash vino` | `sudo -u vino whoami` |
| 3 | Créer la base de données | `createdb vino_voeux` | `psql -l` |
| 4 | Déposer le code | `git clone … /var/www/vino-voeux` | `ls src/app` |
| 5 | Configurer `.env` | `cp .env.example .env && nano .env` | variables renseignées |
| 6 | Installer les dépendances | `npm ci` | `node_modules/` |
| 7 | Créer les tables | `npx drizzle-kit push` | `psql -c "\dt"` |
| 8 | Construire l'application | `npm run build` | `.next/` |
| 9 | Démarrer le service | `pm2 start ecosystem.config.cjs` | `curl /api/health` |
| 10 | Publier en HTTPS | `nginx` + `certbot` | cadenas navigateur |
| 11 | Installer le logo officiel | `/admin` → Paramètres | logo affiché partout |
| 12 | Planifier les sauvegardes | `crontab -e` | fichier `.dump` créé |

Une seule commande regroupe les étapes 4 à 9 :

```bash
bash scripts/deploy.sh
```

---

## Étape 1 — Préparer le serveur

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git nginx certbot python3-certbot-nginx \
                    postgresql postgresql-contrib imagemagick ufw

# Node.js 22 LTS
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs

# PM2 (gestionnaire de processus)
sudo npm install -g pm2

node -v && npm -v && psql --version && pm2 -v
```

Pare-feu :

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

## Étape 2 — Utilisateur de service et arborescence

```bash
sudo useradd -m -s /bin/bash vino
sudo mkdir -p /var/www/vino-voeux /var/log/vino-voeux
sudo chown -R vino:vino /var/www/vino-voeux /var/log/vino-voeux
```

## Étape 3 — Base de données PostgreSQL

```bash
sudo -u postgres psql <<'SQL'
CREATE USER vino WITH PASSWORD 'MotDePasseRobuste';
CREATE DATABASE vino_voeux OWNER vino;
GRANT ALL PRIVILEGES ON DATABASE vino_voeux TO vino;
SQL
```

Test de connexion :

```bash
psql "postgresql://vino:MotDePasseRobuste@127.0.0.1:5432/vino_voeux" -c "select 1"
```

## Étape 4 — Déposer le code

```bash
sudo -u vino git clone <URL_DU_DEPOT> /var/www/vino-voeux
cd /var/www/vino-voeux
```

Sans dépôt git : copiez le projet (hors `node_modules` et `.next`) par `scp`/`rsync`.

## Étape 5 — Configuration `.env`

```bash
cp .env.example .env
openssl rand -hex 32        # valeur à coller dans AUTH_SECRET
nano .env
```

```env
DATABASE_URL=postgresql://vino:MotDePasseRobuste@127.0.0.1:5432/vino_voeux
AUTH_SECRET=<collez-les-64-caracteres>
ADMIN_EMAIL=admin@vino-esvi.org
ADMIN_PASSWORD=<mot-de-passe-administrateur-fort>
NEXT_PUBLIC_APP_URL=https://voeux.mon-ministere.org
PORT=3000
```

> `NEXT_PUBLIC_APP_URL` est **indispensable en production** : c'est cette adresse qui est
> intégrée dans les liens individuels envoyés sur WhatsApp.

## Étape 6 à 9 — Installation, schéma, build, démarrage

```bash
npm ci
npx drizzle-kit push
npm run build
pm2 start ecosystem.config.cjs --env production
pm2 save && pm2 startup      # exécuter la commande affichée par pm2 startup
```

Contrôle immédiat :

```bash
curl -i http://127.0.0.1:3000/api/health     # → {"ok":true}
pm2 logs vino-voeux --lines 30
```

**Variante systemd** (sans PM2) :

```bash
sudo cp deploy/vino-voeux.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now vino-voeux
systemctl status vino-voeux
```

**Variante Docker** :

```bash
docker build -t vino-voeux .
docker volume create vino_uploads
docker run -d --name vino-voeux -p 3000:3000 --env-file .env \
  -v vino_uploads:/app/uploads --restart unless-stopped vino-voeux
```

## Étape 10 — Nom de domaine et HTTPS

```bash
# 1. DNS : enregistrement A  voeux.mon-ministere.org  →  IP du serveur
# 2. Nginx
sudo cp deploy/nginx-vino-voeux.conf /etc/nginx/sites-available/vino-voeux.conf
sudo sed -i 's/voeux.mon-ministere.org/VOTRE_DOMAINE/g' /etc/nginx/sites-available/vino-voeux.conf
sudo ln -s /etc/nginx/sites-available/vino-voeux.conf /etc/nginx/sites-enabled/
sudo nginx -t

# 3. Certificat (certbot crée temporairement la config HTTP)
sudo certbot --nginx -d VOTRE_DOMAINE --redirect -m admin@mon-ministere.org --agree-tos
sudo systemctl reload nginx
```

Vérifications : `https://VOTRE_DOMAINE/api/health`, `https://VOTRE_DOMAINE/admin/login`,
et le cadenas du navigateur.

## Étape 11 — Logo original du ministère

1. `public/branding/logo-vino-esvi-original.png` (fichier fourni par le ministère).
2. Déclinaisons des icônes (voir `/guide`, section 7) :

```bash
cd public/branding
convert logo-vino-esvi-original.png -resize 512x512 -strip icon-512.png
convert logo-vino-esvi-original.png -resize 192x192 -strip icon-192.png
convert logo-vino-esvi-original.png -resize 180x180 -strip apple-touch-icon.png
convert logo-vino-esvi-original.png -resize 400x400 -background "#0b1224" \
        -gravity center -extent 512x512 -strip maskable-512.png
convert logo-vino-esvi-original.png -resize 1024x1024 -strip -quality 88 vino-esvi-logo.jpg
```

3. `/admin` → **Paramètres** → *Logo officiel du ministère* → téléversement ou chemin
   `/branding/logo-vino-esvi-original.png` → **Enregistrer**.
4. Contrôle sur les 5 emplacements : accueil, connexion, barre latérale administrateur, cartes de
   vœux, icône installée sur mobile.

## Étape 12 — Sauvegardes et supervision

```bash
chmod +x scripts/backup.sh
crontab -e
# 0 2 * * * /var/www/vino-voeux/scripts/backup.sh >> /var/log/vino-voeux/backup.log 2>&1
```

Copiez régulièrement le dossier `backups/` hors du serveur (stockage externe ou objet).

---

## Mise en ligne sur Vercel — variables d'environnement

Vercel est un hébergement **serverless** : pas de base PostgreSQL locale, pas de disque persistant.
Prévoyez une base managée (Neon, Supabase, Railway) et, pour des vidéos/musiques durables, un
stockage objet (Vercel Blob, S3, Cloudinary).

Emplacement : **Vercel → projet → Settings → Environment Variables**.

| Variable | Exemple de valeur | Production | Preview | Rôle et remarques |
| --- | --- | --- | --- | --- |
| `DATABASE_URL` | `postgresql://vino:MDP@ep-xxx.eu-central-1.aws.neon.tech/vino_voeux?sslmode=require` | **Oui** | **Oui** | Connexion PostgreSQL managée. Utilisez l'URL *pooled* fournie par l'hébergeur. |
| `AUTH_SECRET` | `openssl rand -hex 32` → 64 caractères | **Oui** | **Oui** | Signature du cookie de session administrateur (HS256). Valeur différente par environnement. |
| `ADMIN_EMAIL` | `admin@vino-esvi.org` | Recommandé | Non | Compte administrateur créé au premier démarrage (défaut : `admin@vino-esvi.org`). |
| `ADMIN_PASSWORD` | `Voeux-2027!Vino-Esvi` | Recommandé | Non | Mot de passe initial, à changer dans `/admin` → Paramètres → Sécurité (défaut : `VINO-ESVI-2026`). |
| `NEXT_PUBLIC_APP_URL` | `https://voeux.mon-ministere.org` | **Oui** | Recommandé | Base des liens individuels `/v/<jeton>` envoyés sur WhatsApp. Variable *build-time* : **Redeploy** obligatoire après modification. Vide ⇒ l'hôte de la requête est utilisé. |
| `UPLOAD_DIR` | `/tmp/uploads` | Recommandé | Recommandé | Dossier d'écriture des médias. Seul `/tmp` est inscriptible sur Vercel, et il est **éphémère**. |
| `NODE_ENV` | `production` | Non | Non | Déjà défini par Vercel. |
| `PORT` | `3000` | Non | Non | Inutile : Vercel injecte le port. |

Variables sensibles à marquer **Sensitive** : `DATABASE_URL`, `AUTH_SECRET`, `ADMIN_PASSWORD`.

### Comment insérer ces variables dans Vercel (pas à pas)

#### Cas 1 : Lors du premier import du projet
1. Dans Vercel, cliquez sur **Add New… → Project**, puis importez votre dépôt Git.
2. Sur la page de configuration **Configure Project**, déroulez la section **« Environment Variables »**.
3. Saisissez chaque paire **Key** et **Value** puis cliquez sur **Add**.
   - *Astuce Vercel* : vous pouvez copier tout un bloc `CLE=VALEUR` et le coller directement dans le premier champ Key, Vercel sépare toutes les lignes automatiquement !
4. Cliquez sur **Deploy**.

#### Cas 2 : Sur un projet déjà déployé
1. Ouvrez votre projet sur **vercel.com**.
2. Cliquez sur l'onglet **Settings** tout en haut.
3. Dans la colonne de gauche, cliquez sur **Environment Variables**.
4. Remplissez **Key** (ex. `DATABASE_URL`) et **Value** (votre lien Neon).
5. Laissez cochées les cases **Production**, **Preview** et **Development**.
6. Cliquez sur **Save**.

#### Comprendre les lignes du tableau :
- **`NEXT_PUBLIC_APP_URL`** : L'URL publique de votre site (ex. `https://vino-voeux.vercel.app` ou votre domaine propre). Sert à fabriquer les liens WhatsApp. **Important** : comme c'est une variable `NEXT_PUBLIC_*`, elle est compilée dans le code. Après l'avoir ajoutée ou modifiée, allez dans **Deployments → ... → Redeploy** !
- **`UPLOAD_DIR`** : Mettez `/tmp/uploads`. Le disque Vercel étant en lecture seule, `/tmp` est le seul dossier inscriptible pour les médias temporaires.
- **`NODE_ENV / PORT`** : Indiqué avec un tiret `—` et `Non / Non` car **vous ne devez PAS les ajouter dans Vercel** (Vercel les gère lui-même).

### Procédure Vercel en 10 étapes

```bash
# 1. Base managée (Neon/Supabase) → copier la connection string
# 2. Vercel → Add New… → Project → importer le dépôt Git (preset Next.js)
# 3. Settings → General → Node.js 22.x ; Build : npm run build ; Output : .next
# 4. Settings → Environment Variables → saisir le tableau ci-dessus
# 5. Deploy
# 6. Créer les tables depuis votre poste (Vercel n'exécute pas drizzle-kit au build)
vercel env pull .env.local
npx drizzle-kit push
# 7. Contrôle de santé
curl https://votre-projet.vercel.app/api/health      # → {"ok":true}
# 8. Settings → Domains : domaine définitif, puis mettre à jour NEXT_PUBLIC_APP_URL + Redeploy
# 9. Logo officiel : déposer le fichier dans public/branding/ avant le déploiement (voir plus haut)
# 10. /admin/login → connexion → changer le mot de passe → recette ci-dessous
```

Équivalent CLI pour les variables :

```bash
npm i -g vercel && vercel link
vercel env add DATABASE_URL        production preview
vercel env add AUTH_SECRET         production preview
vercel env add ADMIN_EMAIL         production
vercel env add ADMIN_PASSWORD      production
vercel env add NEXT_PUBLIC_APP_URL production
vercel env add UPLOAD_DIR          production preview   # valeur : /tmp/uploads
```

### Limites Vercel à connaître

| Contrainte | Valeur | Conséquence pour VINO Vœux |
| --- | --- | --- |
| Corps de requête | 4,5 Mo / fonction | Photos et logos OK ; vidéos et musiques lourdes → stockage objet ou serveur |
| Système de fichiers | Lecture seule sauf `/tmp` (éphémère) | `UPLOAD_DIR=/tmp/uploads` pour tester ; médias durables ⇒ Blob/S3 ou volume |
| Durée d'exécution | 10 s (Hobby) à 60 s+ (Pro) | Imports CSV/Excel de quelques milliers de lignes : OK ; découper au-delà |
| `drizzle-kit push` | Non exécuté au build | À lancer depuis votre poste ou une étape CI |
| Sauvegardes | Pas de cron système ni de `pg_dump` | Vercel Cron (Pro) ou GitHub Action planifiée |
| HTTPS / PWA | Certificat géré par Vercel | Manifeste, service worker et installation mobile fonctionnent |

> **Recommandation** : pour des campagnes avec vidéos et musiques, préférez le déploiement serveur
> ou Docker (étapes 1 à 12 ci-dessus). Vercel convient parfaitement à une publication rapide avec
> photos légères et base managée.

## Recette de mise en ligne (à valider avant l'envoi aux destinataires)

- [ ] `https://…/api/health` renvoie `{"ok":true}`
- [ ] `/admin/login` affiche le logo du ministère et refuse un mauvais mot de passe
- [ ] Le mot de passe administrateur par défaut a été changé
- [ ] Une campagne test a été créée (photo + musique + message ≤ 300 mots)
- [ ] Deux destinataires ont été importés (CSV) sans doublon accepté
- [ ] Les liens générés commencent bien par `https://VOTRE_DOMAINE/v/…`
- [ ] La carte s'ouvre sur un téléphone : étoiles, prénom, photo, message, verset, signature
- [ ] La musique démarre, se met en pause et reprend
- [ ] Le message WhatsApp préparé contient le prénom et le bon lien
- [ ] La statistique « cartes consultées » s'incrémente après ouverture
- [ ] L'application est installable (icône sur l'écran d'accueil)
- [ ] La sauvegarde du jour existe dans `backups/`

## Mise à jour d'une version déjà en ligne

```bash
cd /var/www/vino-voeux
bash scripts/backup.sh
git pull && npm ci && npx drizzle-kit push && npm run build && pm2 restart vino-voeux
```

## Retour arrière (rollback)

```bash
git checkout <commit-precedent>
npm ci && npm run build && pm2 restart vino-voeux
# base : pg_restore -d "$DATABASE_URL" --clean backups/vino-voeux-db-<date>.dump
```

## Journaux et diagnostics

| Besoin | Commande |
| --- | --- |
| Journaux applicatifs | `pm2 logs vino-voeux` ou `journalctl -u vino-voeux -f` |
| Journaux web | `tail -f /var/log/nginx/vino-voeux.access.log` |
| Erreurs Nginx | `tail -f /var/log/nginx/vino-voeux.error.log` |
| État du service | `pm2 status` / `systemctl status vino-voeux` |
| Espace disque des médias | `du -sh uploads/` |
| Connexion base | `psql "$DATABASE_URL" -c "select count(*) from recipients;"` |
