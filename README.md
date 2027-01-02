# VINO Vœux — création et distribution de vœux personnalisés

Application web progressive (PWA) du **ministère Vie Nouvelle Espérance Vivante (VINO-ESVI)**.
Elle permet à un administrateur de créer une campagne de vœux et de générer automatiquement un
lien individuel pour chaque destinataire : message personnel, parole biblique sélectionnée
automatiquement, photo / vidéo, musique de fond et signature de l'expéditeur.

> **Auteur et concepteur : Guy Landry Toukpo-Berger — Ministère VINO-ESVI.**

---

## 1. Deux espaces

| Espace | Accès | Contenu |
| --- | --- | --- |
| Administrateur | `/admin` (authentification obligatoire) | Campagnes, destinataires, bibliothèque multimédia, banque de versets, liens personnalisés, messages WhatsApp préparés, statistiques, paramètres |
| Destinataire | Lien individuel `/v/<jeton>` | Fiche de message animée, sans compte ni installation |

## 2. Installation rapide

```bash
npm install
cp .env .env.local        # puis adapter les variables ci-dessous
npx drizzle-kit push      # création des tables
npm run dev               # http://localhost:3000
```

Variables d'environnement :

```env
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db
AUTH_SECRET=<openssl rand -hex 32>
ADMIN_EMAIL=admin@vino-esvi.org
ADMIN_PASSWORD=VINO-ESVI-2026
NEXT_PUBLIC_APP_URL=https://votre-domaine.org   # en production uniquement
```

Au premier démarrage, l'application crée automatiquement : le compte administrateur, la banque de
**66 versets (Louis Segond 1910, domaine public)** répartie sur les 11 thèmes, une musique d'ambiance
et une campagne de démonstration avec 8 destinataires.

## 3. Mise en ligne (production)

Déploiement automatisé en une commande (code → `.env` → dépendances → schéma → build → PM2 →
contrôle de santé) :

```bash
bash scripts/deploy.sh
```

Déploiement manuel :

```bash
npm ci
npx drizzle-kit push
npm run build
pm2 start ecosystem.config.cjs --env production
pm2 save && pm2 startup
```

Outils fournis :

| Fichier | Rôle |
| --- | --- |
| `DEPLOIEMENT.md` | procédure de mise en ligne en 12 étapes + recette + rollback |
| `scripts/deploy.sh` | déploiement / mise à jour automatisée |
| `scripts/backup.sh` | sauvegarde base + médias + configuration, avec rotation |
| `ecosystem.config.cjs` | démarrage PM2 |
| `deploy/vino-voeux.service` | unité systemd (alternative à PM2) |
| `deploy/nginx-vino-voeux.conf` | reverse proxy HTTPS, uploads volumineux, sécurité |
| `Dockerfile` + `deploy/docker-entrypoint.sh` | image conteneur |
| `.env.example` | modèle de configuration |

### Déployer sur Vercel

Variables à configurer dans **Vercel → Settings → Environment Variables** :

| Variable | Exemple | Prod | Preview | Rôle |
| --- | --- | --- | --- | --- |
| `DATABASE_URL` | `postgresql://vino:MDP@ep-xxx.neon.tech/vino_voeux?sslmode=require` | Oui | Oui | Base PostgreSQL managée (Neon, Supabase, Railway) |
| `AUTH_SECRET` | `openssl rand -hex 32` | Oui | Oui | Signature du cookie de session administrateur |
| `ADMIN_EMAIL` | `admin@vino-esvi.org` | Recommandé | Non | Compte créé au premier démarrage |
| `ADMIN_PASSWORD` | mot de passe fort | Recommandé | Non | Mot de passe initial (à changer dans Paramètres → Sécurité) |
| `NEXT_PUBLIC_APP_URL` | `https://voeux.mon-ministere.org` | Oui | Recommandé | Base des liens individuels envoyés sur WhatsApp (figée au build → *Redeploy* après modification) |
| `UPLOAD_DIR` | `/tmp/uploads` | Recommandé | Recommandé | Écriture des médias ; `/tmp` est éphémère sur Vercel (prévoir Blob/S3 pour du durable) |
| `NODE_ENV` / `PORT` | — | Non | Non | Gérés par Vercel |

```bash
vercel env pull .env.local     # récupérer les variables en local
npx drizzle-kit push           # créer les tables (non exécuté par le build Vercel)
curl https://votre-projet.vercel.app/api/health   # → {"ok":true}
```

Limites à connaître : corps de requête 4,5 Mo, disque en lecture seule (sauf `/tmp` éphémère),
durée de fonction 10–60 s. Pour des vidéos et musiques durables, préférez le déploiement serveur
ou Docker décrit dans `DEPLOIEMENT.md`.

La procédure complète (Nginx, HTTPS, PWA, logo officiel, sauvegardes, dépannage, Vercel) est aussi
disponible dans l'application : **`/guide`**, sections 5, 7, 11 et 12.

## 4. Logo original du ministère

1. Déposer le fichier dans `public/branding/` (ex. `logo-vino-esvi-original.png`).
2. Décliner les icônes PWA (`icon-192.png`, `icon-512.png`, `maskable-512.png`, `apple-touch-icon.png`).
3. Dans `/admin` → **Paramètres** → *Logo officiel du ministère* : téléverser le fichier ou saisir le
   chemin `/branding/logo-vino-esvi-original.png`, puis enregistrer.

La procédure détaillée (commandes ImageMagick, mise à jour du manifeste, purge du service worker,
points de contrôle) figure dans la section 7 du guide `/guide`.

## 5. Structure du projet

```
src/
  app/
    page.tsx                     page d'accueil publique
    guide/page.tsx               procédure d'installation + logo
    admin/                       espace administrateur (protégé)
      login/                     authentification
      (app)/                     layout protégé + tableau de bord, campagnes,
                                 destinataires, médias, versets, statistiques, paramètres
    v/[token]/page.tsx           carte du destinataire (lien individuel)
    apercu/[id]/page.tsx         aperçu administrateur d'une carte
    api/[...rest]/route.tsx      routeur API (authentification, campagnes, destinataires…)
    api/files/[...key]/route.tsx diffusion des médias importés (avec HTTP Range)
  components/                    interface (carte de vœux, champ d'étoiles, administration)
  db/                            schéma Drizzle + initialisation idempotente
  lib/                           utilitaires, authentification, médias, versets, WhatsApp
  server/                        routeur API + requêtes métier
uploads/                         fichiers importés (créé automatiquement)
```

## 6. Règles métier principales

- Message de vœux : **300 mots maximum** (compteur côté interface et contrôle côté serveur).
- Médias : **contrôle avant enregistrement** (extension, type MIME, taille maximale, signature
  binaire réelle du fichier). Présentation au choix : photo seule, vidéo seule, ou les deux.
- Versets : **banque multi-traductions enrichie** (Bible de Jérusalem - BJ, Bible du Semeur - BDS,
  Segond 21 - S21, Louis Segond 1910 - LSG) sur 11 thèmes spirituels, **mode comparateur synoptique**
  pour approfondir les passages selon différentes versions, sélection automatique anti-répétition et
  même verset conservé à chaque consultation.
- Distribution **manuelle** : quatre états suivis — lien généré → message préparé → message partagé
  par l'administrateur → carte consultée par le destinataire. Le statut « partagé » n'est pas une
  confirmation technique de remise par WhatsApp.
- Numéros WhatsApp au format international ; **détection des numéros en double** ; import Excel/CSV.
