"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Icon, ProgressBar, SectionTitle, Spinner, StatCard, StatusBadge, useToast } from "@/components/ui";
import { RecipientsTable } from "@/components/admin/RecipientsTable";
import { CampaignWizard } from "@/components/admin/CampaignWizard";
import { api } from "@/lib/client-api";
import type { ClientCampaign, ClientRecipient } from "@/lib/client-types";
import { THEMES } from "@/lib/verse-bank";
import { copyText } from "@/lib/client-api";
import { formatDate, formatDateTime } from "@/lib/utils";

type Tab = "apercu" | "destinataires" | "distribution" | "reglages";

const TABS: Array<{ id: Tab; label: string; icon: "eye" | "users" | "send" | "settings" }> = [
  { id: "apercu", label: "Aperçu de la carte", icon: "eye" },
  { id: "destinataires", label: "Destinataires", icon: "users" },
  { id: "distribution", label: "Liens & distribution", icon: "send" },
  { id: "reglages", label: "Réglages de la campagne", icon: "settings" },
];

export function CampaignDetail({
  campaign,
  media,
  recipients: initialRecipients,
  campaigns,
}: {
  campaign: ClientCampaign;
  media: { photoUrl: string | null; videoUrl: string | null; audioUrl: string | null; logoUrl: string | null };
  recipients: ClientRecipient[];
  campaigns: Array<{ id: string; name: string; year: number }>;
}) {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<Tab>((searchParams.get("tab") as Tab) || "apercu");
  const [rows, setRows] = useState<ClientRecipient[]>(initialRecipients);
  const [busy, setBusy] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const { notify, element } = useToast();

  const reload = useCallback(async () => {
    try {
      const data = await api.get<{ recipients: ClientRecipient[] }>(`/api/recipients?campaignId=${campaign.id}&limit=2000`);
      setRows(data.recipients);
    } catch {
      /* silencieux */
    }
  }, [campaign.id]);

  useEffect(() => {
    void reload();
  }, [reload, refreshKey]);

  const generateLinks = async () => {
    setBusy("links");
    try {
      const data = await api.post<{ generated: number; total: number; assigned?: number }>(`/api/campaigns/${campaign.id}/links`);
      notify(`${data.total} lien(s) vérifié(s) · ${data.generated} nouveau(x) · ${data.assigned ?? 0} verset(s) attribué(s)`);
      setRefreshKey((value) => value + 1);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur", "error");
    } finally {
      setBusy(null);
    }
  };

  const reassignVerses = async () => {
    if (!window.confirm("Réattribuer automatiquement les versets à tous les destinataires de cette campagne ?")) return;
    setBusy("verses");
    try {
      const data = await api.post<{ assigned: number }>(`/api/campaigns/${campaign.id}/verses`);
      notify(`${data.assigned} verset(s) réattribué(s) sans répétition inutile`);
      setRefreshKey((value) => value + 1);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur", "error");
    } finally {
      setBusy(null);
    }
  };

  const copyAllLinks = async () => {
    const text = rows
      .map((row) => `${row.firstName} ${row.lastName} — ${row.publicUrl ?? row.link ?? ""}`.trim())
      .join("\n");
    const ok = await copyText(text);
    notify(ok ? `${rows.length} lien(s) copié(s)` : "Copie impossible", ok ? "ok" : "error");
  };

  const viewed = rows.filter((row) => row.viewStatus === "viewed");
  const shared = rows.filter((row) => row.shareStatus === "shared");
  const prepared = rows.filter((row) => row.shareStatus === "prepared" || row.shareStatus === "shared");
  const notOpened = rows.filter((row) => row.viewStatus === "not_viewed");
  const openRate = rows.length ? Math.round((viewed.length / rows.length) * 100) : 0;

  return (
    <div>
      {element}
      <SectionTitle
        title={campaign.name}
        subtitle={`Année ${campaign.year} · Expéditeur : ${campaign.senderName || "Non spécifié"} · Lancement : ${campaign.startDate ? formatDateTime(campaign.startDate) : "Immédiat"} · Clôture : ${campaign.endDate ? formatDateTime(campaign.endDate) : "Accès permanent (sans expiration)"} (${campaign.timeZone || "Africa/Porto-Novo"})`}
        icon="campaign"
        action={
          <>
            <StatusBadge status={campaign.status} />
            <Link href="/admin/campaigns" className="btn btn-ghost">
              <Icon name="arrowLeft" className="h-4 w-4" /> Mes campagnes
            </Link>
            <Link href={`/admin/destinataires?campagne=${campaign.id}`} className="btn btn-gold">
              <Icon name="users" className="h-4 w-4" /> Gérer les destinataires
            </Link>
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Destinataires" value={rows.length} icon="users" hint="Liens individuels générés" tone="blue" />
        <StatCard label="Messages préparés" value={prepared.length} icon="send" hint="Prêts à envoyer sur WhatsApp" tone="gold" />
        <StatCard label="Cartes consultées" value={viewed.length} icon="eye" hint={`${openRate} % d'ouverture`} tone="green" />
        <StatCard label="Non ouvertes" value={notOpened.length} icon="clock" hint="Destinataires à relancer" tone="red" />
      </div>

      <div className="panel mb-6 flex flex-wrap gap-1 p-2">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`btn btn-sm flex-1 ${tab === item.id ? "btn-gold" : "btn-ghost"}`}
          >
            <Icon name={item.icon} className="h-4 w-4" /> {item.label}
          </button>
        ))}
      </div>

      {tab === "apercu" ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
          <div className="panel p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="serif text-xl text-cream">Rendu sur mobile</h2>
              <a className="btn btn-ghost btn-sm" href={`/apercu/${campaign.id}`} target="_blank" rel="noreferrer">
                <Icon name="external" className="h-3.5 w-3.5" /> Plein écran
              </a>
            </div>
            <div className="mx-auto aspect-[9/18] w-full max-w-[340px] overflow-hidden rounded-[2rem] border-4 border-night-700 bg-night-950 shadow-2xl">
              <iframe
                src={`/apercu/${campaign.id}`}
                title="Aperçu de la carte de vœux"
                className="h-full w-full"
                loading="lazy"
              />
            </div>
            <p className="mt-4 text-xs leading-relaxed text-cream/50">
              Aperçu généré avec un destinataire réel de la campagne (ou un destinataire fictif si la liste est vide).
              Aucune consultation n'est enregistrée ici.
            </p>
          </div>

          <div className="space-y-5">
            <div className="panel p-5">
              <h2 className="serif mb-3 text-xl text-cream">Composition de la fiche</h2>
              <ul className="space-y-2 text-sm text-cream/75">
                {[
                  { ok: true, label: "Prénom du destinataire + animation d'accueil étoilée" },
                  { ok: campaign.mediaMode !== "video", label: "Photographie" },
                  { ok: campaign.mediaMode !== "photo", label: "Vidéo" },
                  { ok: Boolean(campaign.defaultMessage), label: `Message de vœux (${campaign.defaultMessage.split(/\s+/).filter(Boolean).length} mots / 300)` },
                  { ok: campaign.autoVerse, label: `Parole biblique automatique (${campaign.themes.length} thème(s))` },
                  { ok: Boolean(media.audioUrl), label: "Musique de fond (lecture, pause, reprise)" },
                  { ok: Boolean(campaign.signature), label: "Signature de l'expéditeur" },
                ].map((item) => (
                  <li key={item.label} className="flex items-start gap-2">
                    <Icon
                      name={item.ok ? "check" : "alert"}
                      className={`mt-0.5 h-4 w-4 shrink-0 ${item.ok ? "text-emerald-300" : "text-gold-300"}`}
                    />
                    <span className={item.ok ? "" : "text-cream/50"}>{item.label}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap gap-2">
                {campaign.themes.map((theme) => (
                  <span key={theme} className="badge badge-gold">
                    {THEMES.find((t) => t.id === theme)?.label ?? theme}
                  </span>
                ))}
              </div>
            </div>

            <div className="panel p-5">
              <h2 className="serif mb-3 text-xl text-cream">Médias attachés</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {media.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={media.photoUrl} alt="Photographie de la campagne" className="h-36 w-full rounded-xl object-cover" />
                ) : (
                  <div className="grid h-36 place-items-center rounded-xl border border-white/10 text-xs text-cream/40">
                    Aucune photographie
                  </div>
                )}
                {media.videoUrl ? (
                  <video src={media.videoUrl} controls className="h-36 w-full rounded-xl bg-night-950 object-cover" />
                ) : (
                  <div className="grid h-36 place-items-center rounded-xl border border-white/10 text-xs text-cream/40">
                    Aucune vidéo (mode {campaign.mediaMode})
                  </div>
                )}
              </div>
              {media.audioUrl ? (
                <div className="mt-3 flex items-center gap-3">
                  <Icon name="music" className="h-5 w-5 text-gold-300" />
                  <audio src={media.audioUrl} controls className="h-9 flex-1" />
                </div>
              ) : (
                <p className="mt-3 text-xs text-cream/45">
                  Aucune musique : la carte reste agréable sans son (exigence d'accessibilité).
                </p>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {tab === "destinataires" ? (
        <RecipientsTable campaigns={campaigns} campaignId={campaign.id} lockCampaign />
      ) : null}

      {tab === "distribution" ? (
        <div className="space-y-6">
          <div className="panel p-5">
            <h2 className="serif mb-4 text-xl text-cream">Génération et distribution manuelle</h2>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-gold" disabled={busy === "links"} onClick={() => void generateLinks()}>
                {busy === "links" ? <Spinner className="h-4 w-4" /> : <Icon name="link" className="h-4 w-4" />}
                Générer / vérifier les liens individuels
              </button>
              <button type="button" className="btn btn-outline-gold" disabled={busy === "verses"} onClick={() => void reassignVerses()}>
                {busy === "verses" ? <Spinner className="h-4 w-4" /> : <Icon name="refresh" className="h-4 w-4" />}
                Réattribuer les versets automatiquement
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => void copyAllLinks()}>
                <Icon name="copy" className="h-4 w-4" /> Copier tous les liens
              </button>
              <a className="btn btn-ghost" href={`/api/campaigns/${campaign.id}/export`}>
                <Icon name="download" className="h-4 w-4" /> Exporter en CSV
              </a>
            </div>
            <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-cream/50">
              <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" />
              Distribution manuelle : pour chaque destinataire, le bouton « WhatsApp » prépare le message et ouvre
              wa.me avec le texte pré-rempli. Les quatre états suivis sont : lien généré → message préparé → message
              partagé par l'administrateur → carte consultée par le destinataire. Le statut « partagé » n'est pas une
              confirmation technique de remise par WhatsApp.
            </p>
          </div>

          <div className="panel p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="serif text-xl text-cream">Suivi des quatre états</h2>
              <span className="text-xs text-cream/50">Dernière mise à jour : {formatDateTime(campaign.updatedAt)}</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <ProgressBar value={rows.length ? Math.round((rows.length / Math.max(rows.length, 1)) * 100) : 0} label={`Liens générés (${rows.length})`} />
              <ProgressBar value={rows.length ? Math.round((prepared.length / rows.length) * 100) : 0} label={`Messages préparés (${prepared.length})`} />
              <ProgressBar value={rows.length ? Math.round((shared.length / rows.length) * 100) : 0} label={`Partagés par l'administrateur (${shared.length})`} />
              <ProgressBar value={openRate} label={`Cartes consultées (${viewed.length})`} />
            </div>
          </div>

          <div className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/8 px-5 py-3">
              <h2 className="serif text-lg text-cream">Destinataires à relancer ({notOpened.length})</h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void reload()}>
                <Icon name="refresh" className="h-3.5 w-3.5" /> Actualiser
              </button>
            </div>
            {notOpened.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-cream/55">
                Toutes les cartes de cette campagne ont été consultées. Gloire à Dieu !
              </p>
            ) : (
              <div className="scroll-slim max-h-80 overflow-auto">
                <table className="table-vino">
                  <thead>
                    <tr>
                      <th>Destinataire</th>
                      <th>WhatsApp</th>
                      <th>Statut</th>
                      <th>Lien</th>
                    </tr>
                  </thead>
                  <tbody>
                    {notOpened.slice(0, 100).map((row) => (
                      <tr key={row.id}>
                        <td className="text-cream">
                          {row.firstName} {row.lastName}
                        </td>
                        <td className="text-cream/70">+{row.whatsapp}</td>
                        <td>
                          <StatusBadge status={row.shareStatus} />
                        </td>
                        <td>
                          <code className="block max-w-[240px] truncate rounded bg-white/5 px-2 py-1 text-[0.68rem] text-cream/70">
                            {row.publicUrl ?? row.link}
                          </code>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {tab === "reglages" ? <CampaignWizard campaign={campaign} /> : null}
    </div>
  );
}
