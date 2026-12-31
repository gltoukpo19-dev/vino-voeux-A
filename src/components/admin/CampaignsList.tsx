"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { EmptyState, Icon, ProgressBar, SectionTitle, Spinner, StatusBadge, useToast } from "@/components/ui";
import { api } from "@/lib/client-api";
import type { ClientCampaignSummary } from "@/lib/client-types";
import { THEME_IDS, THEMES } from "@/lib/verse-bank";
import { formatDate, formatDateTime, cn } from "@/lib/utils";

export function CampaignsList({ initial }: { initial: ClientCampaignSummary[] }) {
  const [campaigns, setCampaigns] = useState<ClientCampaignSummary[]>(initial);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<"all" | "draft" | "active" | "closed">("all");
  const { notify, element } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<{ campaigns: ClientCampaignSummary[] }>("/api/campaigns");
      setCampaigns(data.campaigns);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur", "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    if (initial.length === 0) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const generateLinks = async (campaign: ClientCampaignSummary) => {
    try {
      const data = await api.post<{ generated: number; total: number; assigned?: number }>(
        `/api/campaigns/${campaign.id}/links`,
      );
      notify(`${data.generated} lien(s) généré(s), ${data.assigned ?? 0} verset(s) attribué(s)`);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur", "error");
    }
  };

  const remove = async (campaign: ClientCampaignSummary) => {
    if (
      !window.confirm(
        `Supprimer la campagne « ${campaign.name} » et ses ${campaign.stats.recipients} destinataire(s) ? Cette action est définitive.`,
      )
    )
      return;
    try {
      await api.del(`/api/campaigns/${campaign.id}`);
      setCampaigns((prev) => prev.filter((row) => row.id !== campaign.id));
      notify("Campagne supprimée");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur", "error");
    }
  };

  const toggleClose = async (campaign: ClientCampaignSummary) => {
    const isClosed = campaign.status === "closed";
    const nextStatus = isClosed ? "active" : "closed";
    const actionText = isClosed ? "rouvrir" : "clôturer";
    if (!window.confirm(`Voulez-vous ${actionText} la campagne « ${campaign.name} » ?`)) return;
    try {
      await api.patch(`/api/campaigns/${campaign.id}`, { status: nextStatus });
      setCampaigns((prev) =>
        prev.map((c) => (c.id === campaign.id ? { ...c, status: nextStatus } : c)),
      );
      notify(
        isClosed
          ? "Campagne rouverte : les liens des destinataires sont à nouveau accessibles !"
          : "Campagne clôturée : les liens des destinataires sont désormais fermés.",
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur", "error");
    }
  };

  const filtered = campaigns.filter((campaign) => filter === "all" || campaign.status === filter);

  return (
    <div>
      {element}
      <SectionTitle
        title="Mes campagnes"
        subtitle="Chaque campagne porte son message, ses médias, ses thèmes bibliques et la liste de ses destinataires."
        icon="campaign"
        action={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => void load()} disabled={loading}>
              {loading ? <Spinner className="h-4 w-4" /> : <Icon name="refresh" className="h-4 w-4" />} Actualiser
            </button>
            <Link href="/admin/campaigns/nouvelle" className="btn btn-gold">
              <Icon name="plus" className="h-4 w-4" /> Nouvelle campagne
            </Link>
          </>
        }
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {(["all", "draft", "active", "closed"] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={`btn btn-sm ${filter === value ? "btn-gold" : "btn-ghost"}`}
          >
            {value === "all" ? "Toutes" : value === "draft" ? "Brouillons" : value === "active" ? "Actives" : "Clôturées"}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon="campaign"
          title="Aucune campagne"
          description="Créez votre première campagne de vœux : informations générales, médias, message, thèmes bibliques puis destinataires."
          action={
            <Link href="/admin/campaigns/nouvelle" className="btn btn-gold">
              <Icon name="plus" className="h-4 w-4" /> Créer une campagne
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2 2xl:grid-cols-3">
          {filtered.map((campaign) => (
            <article key={campaign.id} className="panel flex flex-col overflow-hidden">
              <div className="relative h-36 overflow-hidden border-b border-gold-400/12 bg-night-900">
                {campaign.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={campaign.photoUrl} alt="" className="h-full w-full object-cover opacity-80" />
                ) : (
                  <div className="grid h-full place-items-center text-cream/25">
                    <Icon name="image" className="h-10 w-10" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-night-950 via-night-950/40 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate serif text-xl font-semibold text-cream">{campaign.name}</p>
                    <p className="text-xs text-cream/60">
                      Année {campaign.year} · {formatDate(campaign.startDate)} → {formatDate(campaign.endDate)}
                    </p>
                  </div>
                  <StatusBadge status={campaign.status} />
                </div>
              </div>

              <div className="flex flex-1 flex-col gap-4 p-5">
                {/* Programmation exacte : Date et Heure visibles pour l'administrateur */}
                <div className="rounded-xl border border-gold-400/20 bg-black/35 p-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-cream/80">
                    <span className="flex items-center gap-1.5 text-cream/60">
                      <Icon name="play" className="h-3.5 w-3.5 text-emerald-300" />
                      <span>Date & Heure de début :</span>
                    </span>
                    <span className="font-semibold text-cream">
                      {campaign.startDate ? formatDateTime(campaign.startDate) : "Lancement immédiat"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-cream/80">
                    <span className="flex items-center gap-1.5 text-cream/60">
                      <Icon name="clock" className="h-3.5 w-3.5 text-gold-300" />
                      <span>Date & Heure de clôture :</span>
                    </span>
                    <span
                      className={cn(
                        "font-semibold",
                        campaign.endDate ? "text-gold-200" : "text-emerald-300",
                      )}
                    >
                      {campaign.endDate ? formatDateTime(campaign.endDate) : "Accès permanent (illimité)"}
                    </span>
                  </div>

                  {campaign.timeZone ? (
                    <div className="pt-1 flex justify-between text-[0.68rem] text-cream/40 border-t border-white/5">
                      <span>Fuseau horaire :</span>
                      <span className="font-mono">{campaign.timeZone}</span>
                    </div>
                  ) : null}
                </div>

                <div className="grid grid-cols-4 gap-2 text-center">
                  {[
                    { label: "Dest.", value: campaign.stats.recipients },
                    { label: "Liens", value: campaign.stats.recipients },
                    { label: "Partagés", value: campaign.stats.shared },
                    { label: "Vues", value: campaign.stats.viewed },
                  ].map((item) => (
                    <div key={item.label} className="panel-soft px-1 py-2">
                      <p className="serif text-xl text-cream">{item.value}</p>
                      <p className="text-[0.62rem] uppercase tracking-wider text-cream/45">{item.label}</p>
                    </div>
                  ))}
                </div>

                <ProgressBar
                  value={campaign.stats.recipients ? Math.round((campaign.stats.viewed / campaign.stats.recipients) * 100) : 0}
                  label="Taux d'ouverture des cartes"
                />

                <div className="flex flex-wrap gap-1.5">
                  {campaign.mediaMode === "both" || campaign.mediaMode === "photo" ? (
                    <span className="badge badge-muted">
                      <Icon name="image" className="h-3 w-3" /> Photo
                    </span>
                  ) : null}
                  {campaign.mediaMode !== "photo" ? (
                    <span className="badge badge-muted">
                      <Icon name="video" className="h-3 w-3" /> Vidéo
                    </span>
                  ) : null}
                  {campaign.hasAudio ? (
                    <span className="badge badge-muted">
                      <Icon name="music" className="h-3 w-3" /> Musique
                    </span>
                  ) : null}
                  {campaign.autoVerse ? (
                    <span className="badge badge-gold">
                      <Icon name="sparkles" className="h-3 w-3" /> Versets automatiques
                    </span>
                  ) : null}
                  {campaign.themes
                    .filter((theme) => THEME_IDS.includes(theme))
                    .slice(0, 3)
                    .map((theme) => (
                      <span key={theme} className="badge badge-blue">
                        {THEMES.find((t) => t.id === theme)?.label ?? theme}
                      </span>
                    ))}
                </div>

                <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/5">
                  <Link href={`/admin/campaigns/${campaign.id}`} className="btn btn-gold btn-sm">
                    <Icon name="eye" className="h-4 w-4" /> Ouvrir
                  </Link>
                  <Link href={`/admin/campaigns/${campaign.id}?tab=reglages`} className="btn btn-ghost btn-sm">
                    <Icon name="edit" className="h-4 w-4" /> Modifier
                  </Link>

                  <button
                    type="button"
                    className={cn(
                      "btn btn-sm",
                      campaign.status === "closed" ? "btn-outline-gold" : "btn-ghost",
                    )}
                    onClick={() => void toggleClose(campaign)}
                    title={
                      campaign.status === "closed"
                        ? "Rouvrir l'accès aux liens de cette campagne"
                        : "Clôturer manuellement cette campagne"
                    }
                  >
                    <Icon name={campaign.status === "closed" ? "check" : "close"} className="h-4 w-4" />
                    <span>{campaign.status === "closed" ? "Rouvrir" : "Clôturer"}</span>
                  </button>

                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => void generateLinks(campaign)}>
                    <Icon name="link" className="h-4 w-4" /> Liens
                  </button>
                  <Link href={`/admin/destinataires?campagne=${campaign.id}`} className="btn btn-ghost btn-sm">
                    <Icon name="users" className="h-4 w-4" /> Destinataires
                  </Link>
                  <button type="button" className="btn btn-danger btn-sm ml-auto" onClick={() => void remove(campaign)}>
                    <Icon name="trash" className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
