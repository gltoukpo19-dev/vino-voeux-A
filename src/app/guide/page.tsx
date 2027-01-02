import Link from "next/link";
import type { ReactNode } from "react";
import { StarField } from "@/components/StarField";
import { Icon } from "@/components/ui";
import { ensureSeed } from "@/db/seed";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Guide d'installation et de mise en production",
  description:
    "Procédure étape par étape d'installation de VINO Vœux, mise en production, PWA et intégration du logo original du ministère VINO-ESVI.",
};

const SECTIONS = [
  { id: "prerequis", label: "1. Prérequis" },
  { id: "installation", label: "2. Installation locale" },
  { id: "base", label: "3. Base de données" },
  { id: "compte", label: "4. Compte administrateur" },
  { id: "production", label: "5. Mise en production" },
  { id: "pwa", label: "6. PWA & mobile" },
  { id: "logo", label: "7. Logo original du ministère" },
  { id: "prise-en-main", label: "8. Prise en main" },
  { id: "maintenance", label: "9. Sauvegarde & maintenance" },
  { id: "depannage", label: "10. Dépannage" },
  { id: "mise-en-ligne", label: "11. Mise en ligne pas à pas" },
  { id: "vercel", label: "12. Déployer sur Vercel" },
];

type EnvVar = {
  name: string;
  example: string;
  production: "Oui" | "Recommandé" | "Non";
  preview: "Oui" | "Recommandé" | "Non";
  role: string;
};

const VERCEL_ENV: EnvVar[] = [
  {
    name: "DATABASE_URL",
    example: "postgresql://vino:MDP@ep-xxx-yyy.eu-central-1.aws.neon.tech/vino_voeux?sslmode=require",
    production: "Oui",
    preview: "Oui",
    role: "Connexion PostgreSQL. Sur Vercel il n'y a pas de base locale : utilisez Neon, Supabase, Railway ou Vercel Marketplace (Postgres). Activez le mode pooled (?sslmode=require) et gardez le port 5432/6543 fourni.",
  },
  {
    name: "AUTH_SECRET",
    example: "9f2c… (64 caractères hexadécimaux — openssl rand -hex 32)",
    production: "Oui",
    preview: "Oui",
    role: "Clé de signature du cookie de session de l'administrateur (HS256). Une valeur différente par environnement évite qu'une session de preview ne fonctionne en production.",
  },
  {
    name: "ADMIN_EMAIL",
    example: "admin@vino-esvi.org",
    production: "Recommandé",
    preview: "Non",
    role: "Adresse du compte administrateur créé automatiquement au premier démarrage. Défaut si absente : admin@vino-esvi.org.",
  },
  {
    name: "ADMIN_PASSWORD",
    example: "Voeux-2027!Vino-Esvi",
    production: "Recommandé",
    preview: "Non",
    role: "Mot de passe initial du compte administrateur. À changer ensuite dans /admin → Paramètres → Sécurité. Défaut si absent : VINO-ESVI-2026.",
  },
  {
    name: "NEXT_PUBLIC_APP_URL",
    example: "https://voeux.mon-ministere.org",
    production: "Oui",
    preview: "Recommandé",
    role: "Base des liens individuels envoyés sur WhatsApp (/v/<jeton>). Variable NEXT_PUBLIC_* : elle est figée au build, il faut Redeploy après modification. Si elle est vide, l'application utilise l'hôte de la requête (donc le domaine du preview).",
  },
  {
    name: "UPLOAD_DIR",
    example: "/tmp/uploads",
    production: "Recommandé",
    preview: "Recommandé",
    role: "Dossier d'écriture des médias importés. Le disque Vercel est éphémère et /tmp est le seul dossier inscriptible : les fichiers déposés disparaissent à chaque redémarrage de fonction. Pour des médias durables, utilisez un stockage objet (Vercel Blob, S3, Cloudinary) ou un déploiement serveur/Docker.",
  },
  {
    name: "NODE_ENV",
    example: "production",
    production: "Non",
    preview: "Non",
    role: "Déjà défini par Vercel — ne pas surcharger.",
  },
  {
    name: "PORT",
    example: "3000",
    production: "Non",
    preview: "Non",
    role: "Inutile sur Vercel : la plateforme injecte elle-même le port d'écoute.",
  },
];

const VERCEL_LIMITS: Array<[string, string, string]> = [
  [
    "Taille du corps de requête",
    "4,5 Mo par fonction serverless",
    "Photos et logos : OK. Vidéos et musiques volumineuses : téléversez-les vers Vercel Blob / S3 depuis le navigateur, ou déployez sur un serveur (sections 5 et 11).",
  ],
  [
    "Système de fichiers",
    "Lecture seule, sauf /tmp (éphémère)",
    "Définissez UPLOAD_DIR=/tmp/uploads pour tester ; en production, branchez un stockage objet ou un volume persistant.",
  ],
  [
    "Durée d'exécution",
    "10 s (Hobby) à 60 s+ (Pro, Fluid compute)",
    "Suffisant pour les imports CSV/Excel de quelques milliers de lignes ; découpez les très gros imports.",
  ],
  [
    "Schéma de base de données",
    "drizzle-kit ne s'exécute pas au build Vercel",
    "Appliquez le schéma depuis votre poste ou une étape CI : DATABASE_URL=… npx drizzle-kit push.",
  ],
  [
    "Tâches planifiées / sauvegardes",
    "Pas de cron système ni de pg_dump local",
    "Utilisez Vercel Cron (Pro) ou une GitHub Action planifiée appelant pg_dump, puis exportez vers un stockage externe.",
  ],
  [
    "PWA et HTTPS",
    "Certificat géré par Vercel",
    "Le manifeste, le service worker et l'installation sur mobile fonctionnent dès que le domaine est en HTTPS.",
  ],
];

function Code({ children }: { children: ReactNode }) {
  return (
    <pre className="scroll-slim my-3 overflow-x-auto rounded-xl border border-gold-400/18 bg-night-950/85 p-4 text-[0.8rem] leading-relaxed text-gold-100/90">
      <code>{children}</code>
    </pre>
  );
}

function Card({ id, title, icon, children }: { id: string; title: string; icon: string; children: ReactNode }) {
  return (
    <section id={id} className="panel scroll-mt-24 p-6 sm:p-8">
      <h2 className="serif flex items-center gap-3 text-2xl text-cream sm:text-3xl">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-gold-400/30 bg-gold-400/10 text-gold-300">
          <Icon name={icon} className="h-5 w-5" />
        </span>
        {title}
      </h2>
      <div className="mt-4 space-y-3 text-sm leading-relaxed text-cream/72">{children}</div>
    </section>
  );
}

export default async function GuidePage() {
  await ensureSeed();
  const settings = await getSettings();

  return (
    <div className="bg-cosmos relative min-h-screen">
      <StarField stars={50} particles={10} seed={23} intensity={0.7} />

      <header className="relative z-10 border-b border-gold-400/12 bg-night-950/80 px-5 py-4 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={settings.logoUrl || "/branding/vino-esvi-logo.png"}
            alt="Logo officiel du ministère"
            width={40}
            height={40}
            className="h-10 w-10 rounded-full object-contain aspect-square gold-ring bg-night-950"
          />
          <div className="mr-auto">
            <p className="serif text-lg text-cream">VINO Vœux — Guide d'installation</p>
            <p className="text-[0.65rem] uppercase tracking-[0.2em] text-gold-300/70">{settings.ministryName}</p>
          </div>
          <Link href="/" className="btn btn-ghost btn-sm">
            <Icon name="arrowLeft" className="h-4 w-4" /> Accueil
          </Link>
          <Link href="/admin" className="btn btn-gold btn-sm">
            <Icon name="lock" className="h-4 w-4" /> Espace administrateur
          </Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-5 py-10">
        <div className="grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)]">
          <nav className="panel h-max p-4 lg:sticky lg:top-6">
            <p className="label mb-2">Sommaire</p>
            <ul className="space-y-1 text-sm">
              {SECTIONS.map((section) => (
                <li key={section.id}>
                  <a href={`#${section.id}`} className="block rounded-lg px-3 py-1.5 text-cream/65 hover:bg-white/5 hover:text-gold-200">
                    {section.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="space-y-6">
            <Card id="prerequis" title="1. Prérequis" icon="info">
              <ul className="list-inside list-disc space-y-1">
                <li>Node.js 20 ou supérieur (recommandé : 22 LTS) et npm 10+.</li>
                <li>PostgreSQL 14 ou supérieur, local ou managé.</li>
                <li>Un serveur Linux (Debian/Ubuntu) ou un hébergement Node.js pour la production.</li>
                <li>Un nom de domaine + certificat HTTPS (obligatoire pour installer la PWA sur mobile).</li>
                <li>Le logo original du ministère au format PNG ou SVG haute résolution.</li>
              </ul>
              <p className="text-xs text-cream/50">
                Vérification : <code>node -v</code>, <code>npm -v</code>, <code>psql --version</code>.
              </p>
            </Card>

            <Card id="installation" title="2. Installation locale étape par étape" icon="download">
              <p>
                <strong className="text-cream">Étape 1 —</strong> Récupérer le code du projet puis entrer dans le dossier :
              </p>
              <Code>{`git clone <url-du-depot> vino-voeux
cd vino-voeux`}</Code>
              <p>
                <strong className="text-cream">Étape 2 —</strong> Installer les dépendances :
              </p>
              <Code>{`npm install`}</Code>
              <p>
                <strong className="text-cream">Étape 3 —</strong> Créer le fichier d'environnement <code>.env</code> à la racine :
              </p>
              <Code>{`# Base de données PostgreSQL
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/vino_voeux

# Sécurité : chaîne longue et aléatoire (signature des sessions)
AUTH_SECRET=remplacez-par-une-chaine-aleatoire-de-64-caracteres

# Compte administrateur créé au premier démarrage
ADMIN_EMAIL=admin@vino-esvi.org
ADMIN_PASSWORD=Changez-Moi-2026

# URL publique (obligatoire en production : sert à générer les liens individuels)
NEXT_PUBLIC_APP_URL=https://voeux.mon-ministere.org`}</Code>
              <p>
                <strong className="text-cream">Étape 4 —</strong> Démarrer en mode développement :
              </p>
              <Code>{`npm run dev
# → http://localhost:3000`}</Code>
              <p className="text-xs text-cream/50">
                Au premier lancement, l'application crée automatiquement : le compte administrateur, la banque de versets
                (Louis Segond 1910, domaine public), une musique d'ambiance de démonstration et une campagne d'exemple.
              </p>
            </Card>

            <Card id="base" title="3. Base de données" icon="settings">
              <p>
                <strong className="text-cream">Créer la base</strong> (si elle n'existe pas) :
              </p>
              <Code>{`sudo -u postgres psql -c "CREATE DATABASE vino_voeux;"
sudo -u postgres psql -c "ALTER USER postgres WITH PASSWORD 'postgres';"`}</Code>
              <p>
                <strong className="text-cream">Créer les tables</strong> (schéma Drizzle, sans fichiers de migration) :
              </p>
              <Code>{`npx drizzle-kit push`}</Code>
              <p>
                <strong className="text-cream">Vérifier</strong> :
              </p>
              <Code>{`psql "$DATABASE_URL" -c "\\dt"
# tables attendues : users, campaigns, media_assets, verses,
#                    recipients, recipient_views, app_settings`}</Code>
              <p className="text-xs text-cream/50">
                Les fichiers importés (photos, vidéos, musiques, logos) ne sont pas stockés dans la base : ils sont écrits
                dans le dossier <code>uploads/</code> à la racine du projet et servis par la route
                <code> /api/files/…</code>.
              </p>
            </Card>

            <Card id="compte" title="4. Compte administrateur et sécurité" icon="lock">
              <ul className="list-inside list-disc space-y-1">
                <li>
                  Connexion : <Link className="text-gold-300 underline" href="/admin/login">/admin/login</Link> avec{" "}
                  <code>ADMIN_EMAIL</code> / <code>ADMIN_PASSWORD</code>.
                </li>
                <li>Changez immédiatement le mot de passe : Paramètres → Sécurité du compte administrateur.</li>
                <li>
                  Renseignez <code>AUTH_SECRET</code> avec une chaîne aléatoire longue :{" "}
                  <code>openssl rand -hex 32</code>.
                </li>
                <li>La session est un cookie HTTP-only, signé (HS256), d'une durée de 12 heures.</li>
                <li>Les cartes des destinataires restent publiques via leur lien individuel (jeton aléatoire non devinable) et ne sont pas indexées par les moteurs de recherche.</li>
              </ul>
            </Card>

            <Card id="production" title="5. Mise en production" icon="campaign">
              <p>
                <strong className="text-cream">Étape 1 —</strong> Construire et tester l'application :
              </p>
              <Code>{`npm run build
npm run start   # http://localhost:3000`}</Code>
              <p>
                <strong className="text-cream">Étape 2 —</strong> Maintenir le processus avec PM2 :
              </p>
              <Code>{`npm install -g pm2
pm2 start npm --name "vino-voeux" -- start
pm2 save && pm2 startup   # redémarrage automatique au boot du serveur`}</Code>
              <p>
                <strong className="text-cream">Étape 3 —</strong> Exposer en HTTPS derrière Nginx :
              </p>
              <Code>{`server {
  listen 443 ssl http2;
  server_name voeux.mon-ministere.org;

  ssl_certificate     /etc/letsencrypt/live/voeux.mon-ministere.org/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/voeux.mon-ministere.org/privkey.pem;

  client_max_body_size 250M;   # vidéos et musiques

  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-Host $host;
    proxy_read_timeout 120s;
  }
}`}</Code>
              <Code>{`sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d voeux.mon-ministere.org`}</Code>
              <p>
                <strong className="text-cream">Étape 4 —</strong> Vérifier la production :
              </p>
              <ul className="list-inside list-disc space-y-1">
                <li>
                  <code>curl https://voeux.mon-ministere.org/api/health</code> doit répondre <code>{"{ \"ok\": true }"}</code>.
                </li>
                <li>Ouvrir /admin, créer une campagne test, importer 2 destinataires, ouvrir un lien sur un téléphone.</li>
                <li>
                  Confirmer que les liens générés utilisent bien le domaine public (variable{" "}
                  <code>NEXT_PUBLIC_APP_URL</code>).
                </li>
              </ul>
            </Card>

            <Card id="pwa" title="6. Application web progressive (PWA)" icon="sparkles">
              <ul className="list-inside list-disc space-y-1">
                <li>Manifeste : <code>public/manifest.webmanifest</code> (nom, icônes, raccourcis, couleur du thème).</li>
                <li>Service worker : <code>public/sw.js</code> — met en cache le shell applicatif et affiche une page hors-ligne élégante. L'API et les cartes ne sont jamais mises en cache.</li>
                <li>
                  Installation côté administrateur : bouton « Installer l'application » dans la barre latérale de /admin,
                  ou menu du navigateur → « Installer ».
                </li>
                <li>
                  Côté destinataire : aucune installation. Le lien WhatsApp ouvre la carte dans le navigateur ; un ajout à
                  l'écran d'accueil reste possible.
                </li>
              </ul>
            </Card>

            <Card id="logo" title="7. Procédure : afficher le logo original du ministère" icon="star">
              <p>
                Cette procédure peut être effectuée <strong className="text-cream">avant ou pendant la mise en
                production</strong>, sans interrompre le service.
              </p>
              <p>
                <strong className="text-cream">Étape 1 — Préparer le fichier original.</strong> Utilisez le fichier fourni
                par le ministère (PNG transparent ou SVG). Format conseillé : carré, 1024 × 1024 px minimum, fond
                transparent ou fond sombre uniforme.
              </p>
              <p>
                <strong className="text-cream">Étape 2 — Déposer le fichier dans le projet.</strong>
              </p>
              <Code>{`mkdir -p public/branding
cp ~/Telechargements/logo-vino-esvi-original.png public/branding/`}</Code>
              <p>
                <strong className="text-cream">Étape 3 — Décliner les icônes de l'application</strong> (ImageMagick,
                installé par <code>sudo apt install imagemagick</code>) :
              </p>
              <Code>{`cd public/branding

convert logo-vino-esvi-original.png -resize 512x512 -strip icon-512.png
convert logo-vino-esvi-original.png -resize 192x192 -strip icon-192.png
convert logo-vino-esvi-original.png -resize 180x180 -strip apple-touch-icon.png

# version « maskable » (marge de sécurité pour Android)
convert logo-vino-esvi-original.png -resize 400x400 \\
  -background "#0b1224" -gravity center -extent 512x512 -strip maskable-512.png

# version web allégée affichée dans l'interface
convert logo-vino-esvi-original.png -resize 1024x1024 -strip -quality 88 vino-esvi-logo.jpg`}</Code>
              <p>
                <strong className="text-cream">Étape 4 — Déclarer le logo dans l'application.</strong> Deux méthodes, au
                choix :
              </p>
              <ul className="list-inside list-disc space-y-1">
                <li>
                  <strong>Par l'interface</strong> : /admin → Paramètres → « Logo officiel du ministère » → téléversement
                  du fichier (contrôle automatique du type et de la taille) ou saisie du chemin{" "}
                  <code>/branding/logo-vino-esvi-original.png</code>, puis « Enregistrer ».
                </li>
                <li>
                  <strong>Par le code</strong> : modifier <code>logoUrl</code> dans{" "}
                  <code>src/lib/settings.ts</code> (valeur par défaut), puis relancer <code>npm run build</code>.
                </li>
              </ul>
              <p>
                <strong className="text-cream">Étape 5 — Mettre à jour le manifeste PWA</strong> si les noms de fichiers
                des icônes changent (<code>public/manifest.webmanifest</code>, clés <code>icons</code>), puis vider le
                cache du service worker :
              </p>
              <Code>{`# dans le navigateur : DevTools → Application → Service workers → Unregister
# puis recharger la page ; le nouveau logo et les nouvelles icônes apparaissent`}</Code>
              <p>
                <strong className="text-cream">Étape 6 — Vérifier l'affichage</strong> sur les 5 emplacements :
              </p>
              <ul className="list-inside list-disc space-y-1">
                <li>Page d'accueil (en-tête et pied de page).</li>
                <li>Page de connexion /admin/login.</li>
                <li>Barre latérale de l'espace administrateur.</li>
                <li>Écran d'accueil et signature de chaque carte de vœux.</li>
                <li>Icône de l'application installée sur téléphone (écran d'accueil).</li>
              </ul>
              <p className="rounded-xl border border-gold-400/25 bg-gold-400/6 p-4 text-xs text-cream/70">
                <strong className="text-gold-200">Bonnes pratiques :</strong> conservez le fichier original non compressé
                dans un dossier de sauvegarde hors du serveur web ; vérifiez que vous disposez du droit d'usage du logo du
                ministère ; évitez les logos de plus de 500 Ko en affichage web (utilisez la version redimensionnée) ;
                testez le rendu en fond sombre et en fond clair.
              </p>
            </Card>

            <Card id="prise-en-main" title="8. Prise en main : première campagne" icon="users">
              <ol className="list-inside list-decimal space-y-2">
                <li>
                  <strong className="text-cream">Bibliothèque multimédia</strong> — importez la photo, la vidéo et la
                  musique (les fichiers sont contrôlés avant enregistrement : extension, MIME, taille, signature binaire).
                </li>
                <li>
                  <strong className="text-cream">Nouvelle campagne</strong> — informations générales (nom, année,
                  expéditeur, signature, date de début, date d'expiration), choix photo seule / vidéo seule / les deux,
                  message de 300 mots maximum, thèmes bibliques, aperçu en direct.
                </li>
                <li>
                  <strong className="text-cream">Mes destinataires</strong> — ajoutez une personne ou importez une liste
                  Excel / CSV (colonnes <code>Prenom</code>, <code>Nom</code>, <code>WhatsApp</code>,{" "}
                  <code>Message</code>, <code>Code</code>). Les numéros en double sont détectés.
                </li>
                <li>
                  <strong className="text-cream">Générer les liens</strong> — chaque destinataire reçoit un lien
                  individuel et un verset attribué automatiquement (stable à chaque consultation, sans répétition inutile).
                </li>
                <li>
                  <strong className="text-cream">WhatsApp</strong> — bouton « WhatsApp » sur une ligne : le message est
                  préparé, wa.me s'ouvre avec le texte pré-rempli, vous envoyez manuellement puis cliquez « J'ai partagé ».
                </li>
                <li>
                  <strong className="text-cream">Statistiques</strong> — suivez les cartes consultées et les destinataires
                  à relancer.
                </li>
              </ol>
            </Card>

            <Card id="maintenance" title="9. Sauvegarde et maintenance" icon="refresh">
              <Code>{`# sauvegarde de la base
pg_dump "$DATABASE_URL" -Fc -f backups/vino-voeux-$(date +%F).dump

# sauvegarde des médias importés
tar -czf backups/uploads-$(date +%F).tar.gz uploads/

# restauration
pg_restore -d "$DATABASE_URL" --clean backups/vino-voeux-2026-01-01.dump

# mise à jour de l'application
git pull && npm install && npx drizzle-kit push && npm run build && pm2 restart vino-voeux`}</Code>
              <p className="text-xs text-cream/50">
                Automatisez ces sauvegardes (cron quotidien) et conservez-les hors du serveur.
              </p>
            </Card>

            <Card id="depannage" title="10. Dépannage" icon="alert">
              <ul className="space-y-2">
                {[
                  ["« DATABASE_URL is required »", "Le fichier .env est absent ou mal chargé : vérifiez sa présence à la racine et redémarrez."],
                  ["Les liens pointent vers localhost", "Renseignez NEXT_PUBLIC_APP_URL avec le domaine public puis relancez npm run build."],
                  ["« Erreur 413 » à l'import d'un audio MP3 ou d'une vidéo", "Le fichier dépasse la limite d'envoi direct de votre hébergeur (Vercel plafonne à 4,5 Mo ; Nginx à 1 Mo par défaut). Solution immédiate : dans /admin/medias, utilisez l'onglet « Ajouter manuellement par Lien / URL » pour lier votre MP3 (Dropbox, Google Drive, S3/Cloudinary, ou dossier /public/audio/) sans limite de taille. Sur Nginx, ajoutez 'client_max_body_size 250M;'."],
                  ["La musique ne démarre pas", "Normal sur le premier chargement sans geste de l'utilisateur : le bouton « Ouvrir ma carte » / « Écouter mon message » lance l'audio. La carte reste complète sans son."],
                  ["Le logo ne se met pas à jour", "Videz le cache du service worker (DevTools → Application → Unregister) et rechargez."],
                  ["Un verset manque pour un thème", "Banque de versets → « Enrichir / Réinitialiser le fonds » : cela importe automatiquement les versets dans toutes les versions (Bible de Jérusalem, Semeur, Segond) sans toucher à vos versets personnalisés."],
                  ["Numéro WhatsApp refusé", "Saisissez l'indicatif international (ex. +229 01 97 45 12 03) ou définissez l'indicatif par défaut dans Paramètres."],
                ].map(([problem, solution]) => (
                  <li key={problem} className="panel-soft p-4">
                    <p className="text-sm text-cream">{problem}</p>
                    <p className="mt-1 text-xs text-cream/60">{solution}</p>
                  </li>
                ))}
              </ul>
            </Card>

            <Card id="mise-en-ligne" title="11. Mettre le projet en ligne, étape par étape" icon="campaign">
              <p>
                Le dépôt contient tous les outils de déploiement : <code>scripts/deploy.sh</code> (déploiement
                automatisé), <code>scripts/backup.sh</code> (sauvegardes), <code>deploy/nginx-vino-voeux.conf</code>,
                <code> deploy/vino-voeux.service</code> (systemd), <code>ecosystem.config.cjs</code> (PM2),
                <code> Dockerfile</code>, <code>.env.example</code> et le document <code>DEPLOIEMENT.md</code>.
              </p>

              <p>
                <strong className="text-cream">Version express</strong> — une seule commande exécute les étapes 4 à 9
                (code, .env, dépendances, schéma, build, démarrage, contrôle de santé) :
              </p>
              <Code>{`cd /var/www/vino-voeux
bash scripts/deploy.sh`}</Code>

              <p className="pt-2">
                <strong className="text-cream">Version détaillée — les 12 étapes :</strong>
              </p>
              <ol className="list-inside list-decimal space-y-2">
                <li>
                  <strong className="text-cream">Préparer le serveur</strong>
                  <Code>{`sudo apt update && sudo apt install -y curl git nginx certbot \\
     python3-certbot-nginx postgresql imagemagick ufw
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs && sudo npm install -g pm2`}</Code>
                </li>
                <li>
                  <strong className="text-cream">Créer l'utilisateur et les dossiers</strong>
                  <Code>{`sudo useradd -m -s /bin/bash vino
sudo mkdir -p /var/www/vino-voeux /var/log/vino-voeux
sudo chown -R vino:vino /var/www/vino-voeux /var/log/vino-voeux`}</Code>
                </li>
                <li>
                  <strong className="text-cream">Créer la base de données</strong>
                  <Code>{`sudo -u postgres psql -c "CREATE USER vino WITH PASSWORD 'MotDePasseRobuste';"
sudo -u postgres psql -c "CREATE DATABASE vino_voeux OWNER vino;"`}</Code>
                </li>
                <li>
                  <strong className="text-cream">Déposer le code</strong>
                  <Code>{`sudo -u vino git clone <URL_DU_DEPOT> /var/www/vino-voeux
cd /var/www/vino-voeux`}</Code>
                </li>
                <li>
                  <strong className="text-cream">Configurer l'environnement</strong> —{" "}
                  <code>NEXT_PUBLIC_APP_URL</code> est indispensable : c'est cette adresse qui est intégrée dans les
                  liens envoyés sur WhatsApp.
                  <Code>{`cp .env.example .env
openssl rand -hex 32      # → AUTH_SECRET
nano .env                 # DATABASE_URL, ADMIN_PASSWORD, NEXT_PUBLIC_APP_URL`}</Code>
                </li>
                <li>
                  <strong className="text-cream">Installer les dépendances</strong>
                  <Code>{`npm ci`}</Code>
                </li>
                <li>
                  <strong className="text-cream">Créer les tables</strong>
                  <Code>{`npx drizzle-kit push
psql "$DATABASE_URL" -c "\\dt"`}</Code>
                </li>
                <li>
                  <strong className="text-cream">Construire l'application</strong>
                  <Code>{`npm run build`}</Code>
                </li>
                <li>
                  <strong className="text-cream">Démarrer et rendre permanent</strong>
                  <Code>{`pm2 start ecosystem.config.cjs --env production
pm2 save && pm2 startup
curl -i http://127.0.0.1:3000/api/health   # → {"ok":true}`}</Code>
                  Alternative systemd :{" "}
                  <code>sudo cp deploy/vino-voeux.service /etc/systemd/system/ && sudo systemctl enable --now vino-voeux</code>.
                  Alternative Docker : <code>docker build -t vino-voeux . && docker run -d -p 3000:3000 --env-file .env -v vino_uploads:/app/uploads vino-voeux</code>.
                </li>
                <li>
                  <strong className="text-cream">Publier en HTTPS</strong> (DNS : enregistrement A vers l'IP du serveur)
                  <Code>{`sudo cp deploy/nginx-vino-voeux.conf /etc/nginx/sites-available/vino-voeux.conf
sudo sed -i 's/voeux.mon-ministere.org/VOTRE_DOMAINE/g' /etc/nginx/sites-available/vino-voeux.conf
sudo ln -s /etc/nginx/sites-available/vino-voeux.conf /etc/nginx/sites-enabled/
sudo nginx -t
sudo certbot --nginx -d VOTRE_DOMAINE --redirect -m admin@mon-ministere.org --agree-tos`}</Code>
                </li>
                <li>
                  <strong className="text-cream">Installer le logo officiel</strong> — section 7 ci-dessus, puis
                  changer le mot de passe administrateur dans Paramètres → Sécurité.
                </li>
                <li>
                  <strong className="text-cream">Planifier les sauvegardes</strong>
                  <Code>{`chmod +x scripts/backup.sh
crontab -e
# 0 2 * * * /var/www/vino-voeux/scripts/backup.sh >> /var/log/vino-voeux/backup.log 2>&1`}</Code>
                </li>
              </ol>

              <div className="mt-4 rounded-xl border border-gold-400/25 bg-gold-400/6 p-4">
                <p className="mb-2 flex items-center gap-2 text-gold-200">
                  <Icon name="check" className="h-4 w-4" /> Recette avant l'envoi aux destinataires
                </p>
                <ul className="grid gap-1 text-xs text-cream/70 sm:grid-cols-2">
                  {[
                    "/api/health répond {\"ok\":true} en HTTPS",
                    "/admin/login affiche le logo du ministère",
                    "Mot de passe administrateur par défaut changé",
                    "Campagne test créée (photo + musique + message ≤ 300 mots)",
                    "Import CSV de 2 destinataires sans doublon",
                    "Liens générés : https://VOTRE_DOMAINE/v/…",
                    "Carte ouverte sur téléphone : étoiles, prénom, média, verset, signature",
                    "Musique : lecture, pause, reprise",
                    "Message WhatsApp préparé avec le bon prénom et le bon lien",
                    "Statistique « cartes consultées » incrémentée",
                    "Application installable sur l'écran d'accueil",
                    "Sauvegarde du jour présente dans backups/",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Icon name="check" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-300" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="panel-soft p-4">
                  <p className="label">Mise à jour d'une version en ligne</p>
                  <Code>{`cd /var/www/vino-voeux
bash scripts/backup.sh
git pull && npm ci
npx drizzle-kit push
npm run build
pm2 restart vino-voeux`}</Code>
                </div>
                <div className="panel-soft p-4">
                  <p className="label">Retour arrière (rollback)</p>
                  <Code>{`git checkout <commit-precedent>
npm ci && npm run build
pm2 restart vino-voeux
pg_restore -d "$DATABASE_URL" --clean \\
  backups/vino-voeux-db-<date>.dump`}</Code>
                </div>
              </div>
            </Card>

            <Card id="vercel" title="12. Déployer sur Vercel — variables d'environnement" icon="external">
              <p>
                Vercel est un hébergement <strong className="text-cream">serverless</strong> : il exécute Next.js sans
                serveur à administrer, mais il n'offre ni base PostgreSQL locale ni disque persistant. Prévoyez donc une
                base managée (Neon, Supabase, Railway) et, pour des vidéos ou des musiques durables, un stockage objet.
              </p>

              <h3 className="serif pt-2 text-xl text-gold-200">
                Tableau des variables à configurer dans Vercel
              </h3>
              <p className="text-xs text-cream/55">
                Emplacement dans Vercel : <strong className="text-cream/80">Votre Projet → onglet « Settings » → sous-menu « Environment Variables »</strong>.
                Cochez <em>Production</em>, <em>Preview</em> et <em>Development</em> selon le tableau.
              </p>

              <div className="scroll-slim overflow-x-auto rounded-xl border border-white/10">
                <table className="table-vino min-w-[880px]">
                  <thead>
                    <tr>
                      <th>Variable</th>
                      <th>Exemple de valeur</th>
                      <th>Production</th>
                      <th>Preview</th>
                      <th>Rôle et remarques</th>
                    </tr>
                  </thead>
                  <tbody>
                    {VERCEL_ENV.map((variable) => (
                      <tr key={variable.name}>
                        <td>
                          <code className="whitespace-nowrap rounded bg-gold-400/12 px-2 py-1 text-[0.75rem] text-gold-200">
                            {variable.name}
                          </code>
                        </td>
                        <td className="max-w-[260px]">
                          <code className="block break-all text-[0.72rem] text-cream/70">{variable.example}</code>
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              variable.production === "Oui"
                                ? "badge-green"
                                : variable.production === "Recommandé"
                                  ? "badge-gold"
                                  : "badge-muted"
                            }`}
                          >
                            {variable.production}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              variable.preview === "Oui"
                                ? "badge-green"
                                : variable.preview === "Recommandé"
                                  ? "badge-gold"
                                  : "badge-muted"
                            }`}
                          >
                            {variable.preview}
                          </span>
                        </td>
                        <td className="text-xs leading-relaxed text-cream/70">{variable.role}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h3 className="serif pt-3 text-xl text-gold-200">
                Comment insérer ces variables dans Vercel pas à pas
              </h3>

              <div className="space-y-4 text-xs leading-relaxed text-cream/75">
                <div className="panel-soft p-4">
                  <p className="font-semibold text-gold-200">
                    Méthode A — Lors du premier import du projet (Écran « Configure Project »)
                  </p>
                  <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-cream/70">
                    <li>Sur Vercel, cliquez sur <strong className="text-cream">Add New… → Project</strong> et importez votre dépôt Git.</li>
                    <li>Sur la page de configuration qui s&apos;ouvre avant de déployer, faites défiler vers le bas jusqu&apos;à la section <strong className="text-cream">« Environment Variables »</strong> et dépliez-la en cliquant dessus.</li>
                    <li>
                      Vous voyez alors deux champs : <strong className="text-cream">Key</strong> (nom de la variable) et <strong className="text-cream">Value</strong> (valeur).
                    </li>
                    <li>Saisissez la première variable (ex. Key = <code>DATABASE_URL</code>, Value = votre lien Neon), puis cliquez sur le bouton <strong className="text-cream">« Add »</strong>.</li>
                    <li>Répétez l&apos;opération pour chacune des variables ci-dessous.</li>
                    <li>Une fois toutes les variables ajoutées dans la liste, cliquez sur le bouton bleu <strong className="text-cream">« Deploy »</strong>.</li>
                  </ol>
                </div>

                <div className="panel-soft p-4">
                  <p className="font-semibold text-gold-200">
                    Méthode B — Sur un projet Vercel déjà créé (Écran « Settings »)
                  </p>
                  <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-cream/70">
                    <li>Ouvrez votre projet sur votre tableau de bord Vercel (<a className="text-gold-300 underline" href="https://vercel.com" target="_blank" rel="noreferrer">vercel.com</a>).</li>
                    <li>Dans la barre de navigation du projet tout en haut, cliquez sur l&apos;onglet <strong className="text-cream">« Settings »</strong> (à côté de <em>Deployments</em>, <em>Analytics</em>, etc.).</li>
                    <li>Dans le menu vertical à gauche, cliquez sur <strong className="text-cream">« Environment Variables »</strong>.</li>
                    <li>
                      Remplissez les champs de saisie :
                      <ul className="mt-1 list-disc pl-4 space-y-1">
                        <li><strong className="text-cream">Key :</strong> tapez le nom exact (ex : <code>DATABASE_URL</code>).</li>
                        <li><strong className="text-cream">Value :</strong> collez la valeur correspondante.</li>
                        <li><strong className="text-cream">Environments :</strong> cochez <em>Production</em>, <em>Preview</em> et <em>Development</em>.</li>
                      </ul>
                    </li>
                    <li>Cliquez sur le bouton bleu <strong className="text-cream">« Save »</strong>. La variable apparaît dans la liste en dessous.</li>
                  </ol>
                </div>

                <div className="panel-soft border border-gold-400/30 bg-gold-400/8 p-4">
                  <p className="font-semibold text-gold-200">
                    ⚡ Astuce gain de temps : le copier-coller en bloc dans Vercel
                  </p>
                  <p className="mt-1 text-cream/75">
                    Vercel gère le collage automatique : vous pouvez copier tout le bloc ci-dessous d&apos;un seul coup,
                    cliquer dans le champ <strong className="text-cream">« Key »</strong> de Vercel et faire <kbd className="rounded bg-black/40 px-1.5 py-0.5">Ctrl+V</kbd>.
                    Vercel va automatiquement découper chaque ligne et pré-remplir toutes les variables d&apos;un coup !
                  </p>
                  <Code>{`DATABASE_URL=postgresql://neondb_owner:VOTRE_MDP@ep-votre-cluster.eu-central-1.aws.neon.tech/neondb?sslmode=require
AUTH_SECRET=remplacez_par_une_cle_secrete_de_32_caracteres_ou_plus
ADMIN_EMAIL=admin@vino-esvi.org
ADMIN_PASSWORD=VINO-ESVI-2026
NEXT_PUBLIC_APP_URL=https://votre-projet.vercel.app
UPLOAD_DIR=/tmp/uploads`}</Code>
                </div>

                <div className="panel-soft p-4">
                  <p className="font-semibold text-cream">
                    Comprendre les 3 dernières lignes du tableau (affichées sur votre capture) :
                  </p>
                  <ul className="mt-2 list-disc space-y-2 pl-5 text-cream/70">
                    <li>
                      <strong className="text-gold-200">NEXT_PUBLIC_APP_URL :</strong> C&apos;est l&apos;URL publique de votre site en ligne (ex. <code>https://vino-voeux.vercel.app</code> ou votre nom de domaine propre). Elle sert à fabriquer les liens que vos destinataires recevront par WhatsApp (ex : <code>https://vino-voeux.vercel.app/v/7skg2ajzr3</code>).<br />
                      <span className="text-gold-300">⚠ Règle capitale :</span> le préfixe <code>NEXT_PUBLIC_</code> est figé au moment de la compilation. Si vous ajoutez ou modifiez cette variable sur un projet déjà déployé, vous <strong>DEVEZ impérativement</strong> aller dans l&apos;onglet <em>Deployments</em> de Vercel, cliquer sur les 3 petits points <code>...</code> de votre dernier déploiement, et cliquer sur <strong className="text-cream">« Redeploy »</strong> pour que vos liens WhatsApp prennent la bonne adresse.
                    </li>
                    <li>
                      <strong className="text-gold-200">UPLOAD_DIR :</strong> Saisissez simplement <code>/tmp/uploads</code>. Sur Vercel, le disque est en lecture seule sauf le dossier temporaire <code>/tmp</code>. Cette variable permet à l&apos;application de savoir où déposer temporairement les fichiers importés sans générer d&apos;erreur.
                    </li>
                    <li>
                      <strong className="text-gold-200">NODE_ENV / PORT :</strong> Le tableau indique <span className="badge badge-muted">Non</span> et <span className="badge badge-muted">—</span> car <strong>VOUS NE DEVEZ PAS les ajouter</strong> dans Vercel ! Vercel définit automatiquement <code>NODE_ENV=production</code> et gère lui-même son propre port réseau. C&apos;est juste un rappel pour vous éviter de les saisir inutilement.
                    </li>
                  </ul>
                </div>
              </div>

              <p className="pt-3 text-xs text-cream/55">
                Pour les utilisateurs de la ligne de commande (CLI Vercel) :
              </p>
              <Code>{`npm i -g vercel
vercel link                      # associe le dossier au projet Vercel

vercel env add DATABASE_URL       production preview
vercel env add AUTH_SECRET        production preview
vercel env add ADMIN_EMAIL        production
vercel env add ADMIN_PASSWORD     production
vercel env add NEXT_PUBLIC_APP_URL production
vercel env add UPLOAD_DIR         production preview   # valeur : /tmp/uploads

vercel env pull .env.local        # récupère les variables pour travailler en local`}</Code>

              <h3 className="serif pt-3 text-xl text-gold-200">Procédure de mise en ligne sur Vercel</h3>
              <ol className="list-inside list-decimal space-y-2">
                <li>
                  <strong className="text-cream">Créer la base de données.</strong> Neon (ou Supabase) → projet →
                  copier la <em>connection string</em> avec <code>?sslmode=require</code>.
                </li>
                <li>
                  <strong className="text-cream">Importer le dépôt.</strong> Vercel → <em>Add New… → Project</em> →
                  importer le dépôt Git contenant VINO Vœux. Framework détecté : <em>Next.js</em>.
                </li>
                <li>
                  <strong className="text-cream">Régler le runtime.</strong> Settings → General → <em>Node.js 22.x</em>.
                  Build Command : <code>npm run build</code> (par défaut) ; Output Directory : <code>.next</code>.
                </li>
                <li>
                  <strong className="text-cream">Saisir les variables</strong> du tableau ci-dessus dans Settings →
                  Environment Variables (avant le premier déploiement).
                </li>
                <li>
                  <strong className="text-cream">Déployer.</strong> Bouton <em>Deploy</em>, puis suivre le journal de
                  build.
                </li>
                <li>
                  <strong className="text-cream">Créer les tables</strong> depuis votre poste (Vercel n'exécute pas
                  drizzle-kit au build) :
                  <Code>{`# .env.local contient la DATABASE_URL de production (vercel env pull)
npx drizzle-kit push
psql "$DATABASE_URL" -c "\\dt"`}</Code>
                </li>
                <li>
                  <strong className="text-cream">Vérifier la santé.</strong>{" "}
                  <code>https://votre-projet.vercel.app/api/health</code> doit renvoyer <code>{"{ \"ok\": true }"}</code>.
                </li>
                <li>
                  <strong className="text-cream">Fixer le domaine définitif.</strong> Settings → Domains (domaine propre
                  ou <code>*.vercel.app</code>), puis mettre à jour <code>NEXT_PUBLIC_APP_URL</code> et cliquer{" "}
                  <em>Redeploy</em> : les liens WhatsApp générés après ce redéploiement utiliseront la bonne adresse.
                </li>
                <li>
                  <strong className="text-cream">Installer le logo officiel.</strong> Le plus fiable sur Vercel est de
                  déposer le fichier dans <code>public/branding/</code> avant le déploiement (section 7), puis de saisir
                  son chemin dans /admin → Paramètres. Le téléversement depuis l'interface n'est durable que si un
                  stockage objet est branché.
                </li>
                <li>
                  <strong className="text-cream">Ouvrir /admin/login</strong>, se connecter avec <code>ADMIN_EMAIL</code>{" "}
                  / <code>ADMIN_PASSWORD</code>, changer immédiatement le mot de passe, puis dérouler la recette
                  (section 11).
                </li>
              </ol>

              <h3 className="serif pt-3 text-xl text-gold-200">Limites Vercel à connaître</h3>
              <div className="scroll-slim overflow-x-auto rounded-xl border border-white/10">
                <table className="table-vino min-w-[720px]">
                  <thead>
                    <tr>
                      <th>Contrainte</th>
                      <th>Valeur sur Vercel</th>
                      <th>Conséquence pour VINO Vœux</th>
                    </tr>
                  </thead>
                  <tbody>
                    {VERCEL_LIMITS.map(([constraint, value, impact]) => (
                      <tr key={constraint}>
                        <td className="text-cream">{constraint}</td>
                        <td className="text-xs text-gold-200/85">{value}</td>
                        <td className="text-xs leading-relaxed text-cream/70">{impact}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="pt-3 text-xs leading-relaxed text-cream/60">
                <strong className="text-gold-200">Recommandation :</strong> pour une campagne avec vidéos et musiques
                (fichiers de plusieurs dizaines de mégaoctets) et une conservation durable des médias, préférez le
                déploiement sur serveur ou en Docker (sections 5 et 11). Vercel reste idéal pour publier rapidement
                l'application avec des photos légères et une banque de versets servie depuis une base managée.
              </p>

              <div className="mt-3 rounded-xl border border-gold-400/25 bg-gold-400/6 p-4 text-xs text-cream/70">
                <p className="mb-1 flex items-center gap-2 text-gold-200">
                  <Icon name="check" className="h-4 w-4" /> Contrôle après déploiement Vercel
                </p>
                <ul className="grid gap-1 sm:grid-cols-2">
                  {[
                    "/api/health renvoie {\"ok\":true}",
                    "/admin/login affiche le logo du ministère",
                    "Connexion administrateur réussie",
                    "Les tables existent (drizzle-kit push)",
                    "Une carte test s'ouvre sur téléphone",
                    "Les liens générés commencent par le domaine de production",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Icon name="check" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-300" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </Card>

            <section className="panel p-6 text-center">
              <p className="serif text-xl text-cream">VINO Vœux</p>
              <p className="mt-1 text-sm text-cream/60">
                Auteur et concepteur : <span className="text-gold-200">Guy Landry Toukpo-Berger</span>
                <br />
                Ministère VINO-ESVI — Vie Nouvelle Espérance Vivante
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Link href="/" className="btn btn-ghost btn-sm">
                  Accueil
                </Link>
                <Link href="/admin" className="btn btn-gold btn-sm">
                  Espace administrateur
                </Link>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
