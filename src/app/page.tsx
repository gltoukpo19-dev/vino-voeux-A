import Link from "next/link";
import { ensureSeed } from "@/db/seed";
import { getSettings } from "@/lib/settings";
import { StarField } from "@/components/StarField";
import { Icon, type IconName } from "@/components/ui";
import { THEMES } from "@/lib/verse-bank";
import { db } from "@/db";
import { verses } from "@/db/schema";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

const FEATURES: Array<{ icon: IconName; title: string; text: string }> = [
  { icon: "campaign", title: "Campagnes de vœux", text: "Nom, année, expéditeur, signature, dates de début et d'expiration des liens." },
  { icon: "media", title: "Photos, vidéos, audios", text: "Bibliothèque multimédia avec contrôle des fichiers avant enregistrement." },
  { icon: "edit", title: "Message de 300 mots", text: "Compteur de mots, message commun complété d'un mot personnel par destinataire." },
  { icon: "users", title: "Liste de destinataires", text: "Ajout, modification, import Excel / CSV, détection des numéros en double, recherche." },
  { icon: "book", title: "Parole biblique automatique", text: "11 thèmes, sélection sans répétition inutile, même verset à chaque consultation." },
  { icon: "link", title: "Liens individuels", text: "Un lien personnel par destinataire, ouvert sans compte ni installation." },
  { icon: "whatsapp", title: "Messages WhatsApp préparés", text: "Texte pré-rempli, envoi manuel, suivi : généré → préparé → partagé → consulté." },
  { icon: "chart", title: "Statistiques", text: "Campagnes, destinataires, liens, partages, consultations et cartes non ouvertes." },
];

const STEPS = [
  { n: "01", title: "Créer la campagne", text: "Informations générales, médias contrôlés, message et thèmes bibliques." },
  { n: "02", title: "Importer les destinataires", text: "Fichier Excel / CSV ou saisie manuelle, numéros au format international." },
  { n: "03", title: "Générer les liens", text: "Un lien individuel par personne, verset attribué automatiquement." },
  { n: "04", title: "Partager sur WhatsApp", text: "Message préparé pour chaque destinataire, puis suivi des consultations." },
];

export default async function LandingPage() {
  await ensureSeed();
  const settings = await getSettings();
  const [verse] = await db
    .select()
    .from(verses)
    .where(sql`${verses.theme} = 'esperance'`)
    .limit(1);

  return (
    <div className="bg-cosmos relative min-h-screen overflow-x-hidden">
      <StarField stars={90} particles={20} seed={4} />

      {/* Bandeau supérieur */}
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={settings.logoUrl || "/branding/vino-esvi-logo.png"}
            alt="Logo officiel du ministère VINO-ESVI"
            width={44}
            height={44}
            className="h-11 w-11 rounded-full object-contain aspect-square gold-ring bg-night-950"
          />
          <div className="leading-tight">
            <p className="serif text-lg font-semibold text-cream">VINO Vœux</p>
            <p className="text-[0.65rem] uppercase tracking-[0.2em] text-gold-300/70">{settings.ministryShortName}</p>
          </div>
        </div>
        <nav className="flex items-center gap-2">
          <Link href="/guide" className="btn btn-ghost btn-sm">
            <Icon name="file" className="h-4 w-4" /> Guide d'installation
          </Link>
          <Link href="/admin" className="btn btn-gold btn-sm">
            <Icon name="lock" className="h-4 w-4" /> Espace administrateur
          </Link>
        </nav>
      </header>

      {/* Héro */}
      <section className="relative z-10 mx-auto max-w-6xl px-5 pb-16 pt-10 sm:pt-16">
        <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <p className="anim-fade inline-flex items-center gap-2 rounded-full border border-gold-400/30 bg-gold-400/10 px-4 py-1.5 text-xs uppercase tracking-[0.22em] text-gold-200">
              <Icon name="sparkles" className="h-3.5 w-3.5" /> Application web progressive
            </p>
            <h1 className="serif anim-rise mt-6 text-5xl font-semibold leading-[1.05] text-cream sm:text-6xl lg:text-7xl">
              Des vœux <span className="gold-text">personnels</span>,<br />
              une Parole pour chaque cœur
            </h1>
            <p className="anim-rise mt-6 max-w-xl text-base leading-relaxed text-cream/70" style={{ animationDelay: "0.15s" }}>
              {settings.ministryName} crée une campagne de vœux, et l'application génère automatiquement un lien
              individuel pour chaque destinataire : un message personnel, une parole biblique choisie selon le thème de
              la campagne, une photo ou une vidéo, et une ambiance musicale.
            </p>
            <div className="anim-rise mt-8 flex flex-wrap gap-3" style={{ animationDelay: "0.3s" }}>
              <Link href="/admin" className="btn btn-gold px-6 py-3">
                <Icon name="plus" className="h-4 w-4" /> Créer une campagne
              </Link>
              <Link href="/admin/login" className="btn btn-outline-gold px-6 py-3">
                <Icon name="lock" className="h-4 w-4" /> Se connecter
              </Link>
              <Link href="/guide" className="btn btn-ghost px-6 py-3">
                <Icon name="file" className="h-4 w-4" /> Procédure d'installation
              </Link>
            </div>
            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4">
              {[
                { label: "Thèmes bibliques", value: THEMES.length },
                { label: "Mots maximum", value: 300 },
                { label: "Installation", value: "Aucune" },
              ].map((item) => (
                <div key={item.label} className="panel-soft px-4 py-3 text-center">
                  <dt className="text-[0.62rem] uppercase tracking-[0.16em] text-cream/45">{item.label}</dt>
                  <dd className="serif text-2xl text-gold-200">{item.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Maquette de la carte */}
          <div className="anim-scale-in relative mx-auto w-full max-w-sm" style={{ animationDelay: "0.25s" }}>
            <div className="rounded-[2.2rem] border border-gold-400/25 bg-night-950/80 p-3 shadow-[0_50px_120px_-50px_rgba(238,195,100,0.55)]">
              <div className="bg-cosmos relative overflow-hidden rounded-[1.7rem] p-6 text-center">
                <StarField stars={40} particles={10} seed={17} intensity={0.9} />
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={settings.logoUrl || "/branding/vino-esvi-logo.png"}
                    alt="Emblème VINO-ESVI"
                    width={56}
                    height={56}
                    className="mx-auto h-14 w-14 rounded-full object-contain aspect-square gold-ring bg-night-950"
                  />
                  <p className="mt-4 text-[0.6rem] uppercase tracking-[0.32em] text-gold-300/80">Une attention pour</p>
                  <p className="serif mt-2 text-4xl font-semibold">
                    <span className="gold-text">Ruth</span>
                  </p>
                  <p className="serif mt-3 text-xl text-cream">Mon Vœu pour Toi</p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/demo/carte-etoiles.jpg"
                    alt="Illustration de la carte"
                    className="mt-4 h-36 w-full rounded-2xl border border-gold-400/25 object-cover"
                  />
                  <p className="mt-4 text-left text-xs leading-relaxed text-cream/75">
                    Bien-aimé(e), en cette saison nouvelle, je rends grâce à Dieu pour ta vie…
                  </p>
                  <div className="mt-4 rounded-2xl border border-gold-400/25 bg-night-900/70 p-3">
                    <p className="text-[0.55rem] uppercase tracking-[0.24em] text-gold-300/75">Parole biblique</p>
                    <p className="serif mt-1 text-sm italic leading-relaxed text-cream/90">
                      « {verse?.text.slice(0, 110) ?? "Que le Dieu de l'espérance vous remplisse de toute joie"}… »
                    </p>
                    <p className="serif mt-1 text-sm font-semibold text-gold-300">{verse?.reference ?? "Jérémie 29:11"}</p>
                  </div>
                  <div className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-gold-400/25 bg-night-950/70 px-3 py-2 text-xs text-cream/70">
                    <Icon name="play" className="h-3.5 w-3.5 text-gold-300" /> Écouter mon message
                  </div>
                </div>
              </div>
            </div>
            <p className="mt-3 text-center text-xs text-cream/45">
              Aperçu de la fiche reçue par le destinataire via son lien personnel
            </p>
          </div>
        </div>
      </section>

      {/* Deux espaces */}
      <section className="relative z-10 mx-auto max-w-6xl px-5 pb-16">
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="panel p-7">
            <span className="badge badge-gold">
              <Icon name="lock" className="h-3.5 w-3.5" /> /admin — authentification requise
            </span>
            <h2 className="serif mt-4 text-3xl text-cream">Espace administrateur</h2>
            <ul className="mt-4 space-y-2 text-sm text-cream/70">
              {[
                "Créer et gérer les campagnes de vœux",
                "Importer photos, vidéos et fichiers audio (contrôle avant enregistrement)",
                "Rédiger un message de 300 mots maximum",
                "Gérer la liste des destinataires (import Excel / CSV, doublons, recherche)",
                "Sélectionner automatiquement les versets bibliques par thème",
                "Générer les liens personnalisés et préparer les messages WhatsApp",
                "Consulter les statistiques de consultation",
                "Voir l'aperçu exact de la carte générée",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="panel p-7">
            <span className="badge badge-green">
              <Icon name="link" className="h-3.5 w-3.5" /> Lien personnel — sans compte ni installation
            </span>
            <h2 className="serif mt-4 text-3xl text-cream">Espace destinataire</h2>
            <ul className="mt-4 space-y-2 text-sm text-cream/70">
              {[
                "Écran d'accueil avec animation d'étoiles",
                "Apparition progressive du prénom",
                "Titre « Mon Vœu pour Toi »",
                "Photographie et/ou vidéo de la campagne",
                "Message de vœux personnalisé",
                "Parole biblique et sa référence",
                "Musique de fond : lecture, pause, reprise",
                "Signature de l'expéditeur",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Icon name="star" className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" />
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs leading-relaxed text-cream/45">
              La carte reste agréable sans son et avec une connexion lente : animations en CSS, médias chargés
              progressivement, repli gracieux si la vidéo ou l'audio ne passent pas.
            </p>
          </div>
        </div>
      </section>

      {/* Fonctionnalités */}
      <section className="relative z-10 mx-auto max-w-6xl px-5 pb-16">
        <h2 className="serif mb-6 text-center text-4xl text-cream">Tout pour une campagne réussie</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feature) => (
            <div key={feature.title} className="panel p-5">
              <span className="grid h-10 w-10 place-items-center rounded-xl border border-gold-400/25 bg-gold-400/10 text-gold-300">
                <Icon name={feature.icon} className="h-5 w-5" />
              </span>
              <h3 className="serif mt-3 text-xl text-cream">{feature.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-cream/60">{feature.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Déroulé */}
      <section className="relative z-10 mx-auto max-w-6xl px-5 pb-16">
        <h2 className="serif mb-6 text-center text-4xl text-cream">Comment cela fonctionne</h2>
        <ol className="grid gap-4 md:grid-cols-4">
          {STEPS.map((step) => (
            <li key={step.n} className="panel relative overflow-hidden p-6">
              <span className="serif absolute -right-2 -top-4 text-7xl text-gold-400/10">{step.n}</span>
              <p className="text-xs uppercase tracking-[0.2em] text-gold-300/70">Étape {step.n}</p>
              <h3 className="serif mt-2 text-2xl text-cream">{step.title}</h3>
              <p className="mt-2 text-sm text-cream/60">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Thèmes */}
      <section className="relative z-10 mx-auto max-w-6xl px-5 pb-16">
        <div className="panel p-7">
          <h2 className="serif text-3xl text-cream">Banque de versets organisée par thèmes</h2>
          <p className="mt-2 max-w-3xl text-sm text-cream/60">
            L'administrateur active la sélection automatique, l'application identifie les thèmes de la campagne, choisit
            un verset approprié, l'associe à chaque destinataire et le conserve identique lors des consultations
            suivantes. Les répétitions inutiles sont évitées tant que la banque le permet.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {THEMES.map((theme) => (
              <span key={theme.id} className="badge badge-gold">
                <span aria-hidden>{theme.emoji}</span> {theme.label}
              </span>
            ))}
          </div>
          <p className="mt-4 text-xs leading-relaxed text-cream/45">
            Traduction par défaut : Louis Segond 1910, dans le domaine public — les conditions d'utilisation autorisent
            librement son intégration. Toute autre traduction doit faire l'objet d'une vérification de licence.
          </p>
        </div>
      </section>

      {/* Pied de page */}
      <footer className="relative z-10 border-t border-gold-400/12 bg-night-950/70 px-5 py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-5 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={settings.logoUrl || "/branding/vino-esvi-logo.png"}
            alt="Logo officiel du ministère"
            width={64}
            height={64}
            className="h-16 w-16 rounded-full object-contain aspect-square gold-ring bg-night-950"
          />
          <div>
            <p className="serif text-2xl text-cream">{settings.ministryName}</p>
            <p className="mt-1 text-sm text-cream/60">
              Auteur et concepteur : <span className="text-gold-200">{settings.authorName}</span> — {settings.authorRole}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Link href="/admin" className="btn btn-gold btn-sm">
              Espace administrateur
            </Link>
            <Link href="/guide" className="btn btn-ghost btn-sm">
              Installation & logo
            </Link>
          </div>
          <p className="max-w-2xl text-xs leading-relaxed text-cream/40">
            La distribution des liens est manuelle : l'application prépare le message WhatsApp, l'administrateur l'envoie.
            Le statut « partagé » est une déclaration de l'administrateur et ne constitue pas une confirmation technique
            de remise par WhatsApp.
          </p>
        </div>
      </footer>
    </div>
  );
}
