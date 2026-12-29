"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { EmptyState, Icon, ProgressBar, SectionTitle, Spinner, StatCard, StatusBadge, useToast, type IconName } from "@/components/ui";
import { api } from "@/lib/client-api";

type Stats = {
  campaigns: number;
  recipients: number;
  links: number;
  prepared: number;
  shared: number;
  viewed: number;
  notViewed: number;
  totalViews: number;
  openRate: number;
  shareRate: number;
  assets: number;
  verses: number;
  perCampaign: Array<{
    id: string;
    name: string;
    year: number;
    status: string;
    recipients: number;
    viewed: number;
    shared: number;
    openRate: number;
  }>;
};

const QUICK_ACTIONS: Array<{ href: string; label: string; description: string; icon: IconName }> = [
  { href: "/admin/campaigns/nouvelle", label: "Nouvelle campagne", description: "Créer une campagne de vœux", icon: "plus" },
  { href: "/admin/campaigns", label: "Mes campagnes", description: "Gérer, dupliquer, clôturer", icon: "campaign" },
  { href: "/admin/destinataires", label: "Mes destinataires", description: "Importer, rechercher, partager", icon: "users" },
  { href: "/admin/medias", label: "Bibliothèque multimédia", description: "Photos, vidéos, audios contrôlés", icon: "media" },
  { href: "/admin/versets", label: "Banque de versets", description: "11 thèmes, sélection automatique", icon: "book" },
  { href: "/admin/statistiques", label: "Statistiques", description: "Consultations et ouvertures", icon: "chart" },
  { href: "/admin/parametres", label: "Paramètres", description: "Logo officiel, expéditeur, WhatsApp", icon: "settings" },
];

export function Dashboard({ adminName }: { adminName: string }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { notify, element } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<{ stats: Stats }>("/api/stats");
      setStats(data.stats);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur de chargement");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !stats) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center gap-3 text-cream/60">
        <Spinner className="h-5 w-5" /> Chargement du tableau de bord…
      </div>
    );
  }

  if (error && !stats) {
    return (
      <EmptyState
        icon="alert"
        title="Tableau de bord indisponible"
        description={error}
        action={
          <button type="button" className="btn btn-gold" onClick={() => void load()}>
            <Icon name="refresh" className="h-4 w-4" /> Réessayer
          </button>
        }
      />
    );
  }

  const s = stats as Stats;

  return (
    <div>
      {element}
      <SectionTitle
        title={`Shalom, ${adminName.split(" ")[0]}`}
        subtitle="Vue d'ensemble de vos campagnes de vœux : liens générés, messages préparés, partages et consultations."
        icon="dashboard"
        action={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => { void load(); notify("Statistiques actualisées"); }}>
              <Icon name="refresh" className="h-4 w-4" /> Actualiser
            </button>
            <Link href="/admin/campaigns/nouvelle" className="btn btn-gold">
              <Icon name="plus" className="h-4 w-4" /> Nouvelle campagne
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Campagnes créées" value={s.campaigns} icon="campaign" hint="Total de toutes les campagnes" tone="gold" />
        <StatCard label="Destinataires enregistrés" value={s.recipients} icon="users" hint="Toutes campagnes confondues" tone="blue" />
        <StatCard label="Liens générés" value={s.links} icon="link" hint="Liens individuels actifs" tone="gold" />
        <StatCard label="Liens partagés" value={s.shared} icon="whatsapp" hint={`${s.shareRate} % des destinataires`} tone="green" />
        <StatCard label="Cartes consultées" value={s.viewed} icon="eye" hint={`${s.totalViews} ouvertures cumulées · ${s.openRate} %`} tone="green" />
        <StatCard label="Cartes non ouvertes" value={s.notViewed} icon="clock" hint="Destinataires à relancer" tone="red" />
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-3">
        <div className="panel p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="serif text-xl text-cream">Progression par campagne</h2>
            <Link href="/admin/campaigns" className="btn btn-ghost btn-sm">
              Voir tout <Icon name="chevronRight" className="h-4 w-4" />
            </Link>
          </div>
          {s.perCampaign.length === 0 ? (
            <p className="py-6 text-center text-sm text-cream/50">Aucune campagne pour l'instant.</p>
          ) : (
            <ul className="space-y-5">
              {s.perCampaign.slice(0, 6).map((campaign) => (
                <li key={campaign.id}>
                  <div className="mb-1.5 flex flex-wrap items-center gap-2">
                    <Link href={`/admin/campaigns/${campaign.id}`} className="text-sm font-medium text-cream hover:text-gold-200">
                      {campaign.name}
                    </Link>
                    <StatusBadge status={campaign.status} />
                    <span className="ml-auto text-xs text-cream/50">
                      {campaign.viewed}/{campaign.recipients} consultées · {campaign.shared} partagées
                    </span>
                  </div>
                  <ProgressBar value={campaign.openRate} label={`Taux d'ouverture — ${campaign.year}`} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="panel p-5">
          <h2 className="serif mb-4 text-xl text-cream">Ressources</h2>
          <ul className="space-y-3 text-sm">
            <li className="panel-soft flex items-center gap-3 px-4 py-3">
              <Icon name="media" className="h-5 w-5 text-gold-300" />
              <span className="text-cream/75">Médias importés</span>
              <span className="ml-auto serif text-xl text-cream">{s.assets}</span>
            </li>
            <li className="panel-soft flex items-center gap-3 px-4 py-3">
              <Icon name="book" className="h-5 w-5 text-gold-300" />
              <span className="text-cream/75">Versets actifs</span>
              <span className="ml-auto serif text-xl text-cream">{s.verses}</span>
            </li>
            <li className="panel-soft flex items-center gap-3 px-4 py-3">
              <Icon name="send" className="h-5 w-5 text-gold-300" />
              <span className="text-cream/75">Messages préparés</span>
              <span className="ml-auto serif text-xl text-cream">{s.prepared}</span>
            </li>
          </ul>
          <p className="mt-4 text-xs leading-relaxed text-cream/45">
            Le statut « partagé » est une déclaration manuelle de l'administrateur : il ne constitue pas une
            confirmation technique de remise par WhatsApp.
          </p>
        </div>
      </div>

      <h2 className="serif mt-10 mb-4 text-xl text-cream">Actions principales</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {QUICK_ACTIONS.map((action) => (
          <Link
            key={action.href}
            href={action.href}
            className="panel group flex items-start gap-3 p-5 transition-transform duration-200 hover:-translate-y-0.5 hover:border-gold-400/40"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-gold-400/25 bg-gold-400/10 text-gold-300 transition-colors group-hover:bg-gold-400/20">
              <Icon name={action.icon} className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium text-cream">{action.label}</span>
              <span className="mt-0.5 block text-xs text-cream/50">{action.description}</span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
