"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  EmptyState,
  Field,
  Icon,
  Modal,
  Spinner,
  StatusBadge,
  useToast,
} from "@/components/ui";
import { api, buildQuery, copyText } from "@/lib/client-api";
import type { ClientRecipient, ImportRow } from "@/lib/client-types";
import { countWords, formatDate, initials, MAX_MESSAGE_WORDS, prettyPhone } from "@/lib/utils";

type CampaignOption = { id: string; name: string; year: number };

type WhatsappPanel = {
  recipient: ClientRecipient;
  message: string;
  link: string;
  waLink: string;
  apiLink: string;
} | null;

export function RecipientsTable({
  campaigns,
  campaignId,
  lockCampaign = false,
}: {
  campaigns: CampaignOption[];
  campaignId?: string | null;
  lockCampaign?: boolean;
}) {
  const [rows, setRows] = useState<ClientRecipient[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [shareFilter, setShareFilter] = useState("");
  const [viewFilter, setViewFilter] = useState("");
  const [selectedCampaign, setSelectedCampaign] = useState<string>(campaignId ?? campaigns[0]?.id ?? "");
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<ClientRecipient | "new" | null>(null);
  const [wa, setWa] = useState<WhatsappPanel>(null);
  const [waBusy, setWaBusy] = useState<string | null>(null);
  const [importRows, setImportRows] = useState<ImportRow[] | null>(null);
  const [importSummary, setImportSummary] = useState<{ inserted: number; duplicates: number; invalid: number } | null>(null);
  const [importing, setImporting] = useState(false);
  const [allowDuplicates, setAllowDuplicates] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const { notify, element } = useToast();

  const effectiveCampaign = lockCampaign ? campaignId ?? "" : selectedCampaign;

  const load = useCallback(async () => {
    if (!effectiveCampaign) {
      setRows([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await api.get<{ recipients: ClientRecipient[] }>(
        `/api/recipients${buildQuery({
          campaignId: effectiveCampaign,
          q,
          shareStatus: shareFilter,
          viewStatus: viewFilter,
          limit: 1000,
        })}`,
      );
      setRows(data.recipients);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur de chargement", "error");
    } finally {
      setLoading(false);
    }
  }, [effectiveCampaign, notify, q, shareFilter, viewFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const duplicateNumbers = useMemo(() => {
    const counts = new Map<string, number>();
    rows.forEach((row) => counts.set(row.whatsapp, (counts.get(row.whatsapp) ?? 0) + 1));
    return new Set(Array.from(counts.entries()).filter(([, n]) => n > 1).map(([phone]) => phone));
  }, [rows]);

  const toggle = (id: string) => {
    setSelection((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    setSelection((prev) => (prev.size === rows.length ? new Set() : new Set(rows.map((row) => row.id))));
  };

  const prepareWhatsapp = async (recipient: ClientRecipient) => {
    setWaBusy(recipient.id);
    try {
      const data = await api.post<WhatsappPanel & object>(`/api/recipients/${recipient.id}/whatsapp`);
      setWa(data as WhatsappPanel);
      setRows((prev) =>
        prev.map((row) =>
          row.id === recipient.id
            ? { ...row, shareStatus: row.shareStatus === "shared" ? "shared" : "prepared", link: data?.link ?? row.link }
            : row,
        ),
      );
      notify("Message WhatsApp préparé");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur", "error");
    } finally {
      setWaBusy(null);
    }
  };

  const markShared = async (recipient: ClientRecipient) => {
    try {
      await api.post(`/api/recipients/${recipient.id}/shared`, { note: "Partage manuel par l'administrateur" });
      setRows((prev) =>
        prev.map((row) => (row.id === recipient.id ? { ...row, shareStatus: "shared", sharedAt: new Date().toISOString() } : row)),
      );
      notify("Marqué comme partagé par l'administrateur");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur", "error");
    }
  };

  const copy = async (value: string, label: string) => {
    const ok = await copyText(value);
    notify(ok ? `${label} copié` : "Copie impossible sur ce navigateur", ok ? "ok" : "error");
  };

  const remove = async (recipient: ClientRecipient) => {
    if (!window.confirm(`Supprimer ${recipient.firstName} ${recipient.lastName} ? Son lien personnel deviendra inactif.`)) return;
    try {
      await api.del(`/api/recipients/${recipient.id}`);
      setRows((prev) => prev.filter((row) => row.id !== recipient.id));
      notify("Destinataire supprimé");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur", "error");
    }
  };

  const bulkDelete = async () => {
    if (!selection.size) return;
    if (!window.confirm(`Supprimer ${selection.size} destinataire(s) sélectionné(s) ?`)) return;
    try {
      await api.post("/api/recipients/bulk-delete", { ids: Array.from(selection) });
      setRows((prev) => prev.filter((row) => !selection.has(row.id)));
      notify(`${selection.size} destinataire(s) supprimé(s)`);
      setSelection(new Set());
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur", "error");
    }
  };

  const generateLinks = async () => {
    if (!effectiveCampaign) return;
    try {
      const data = await api.post<{ generated: number; total: number; assigned?: number }>(
        `/api/campaigns/${effectiveCampaign}/links`,
      );
      notify(`${data.total} lien(s) vérifié(s), ${data.generated} nouveau(x) lien(s) généré(s), ${data.assigned ?? 0} verset(s) attribué(s)`);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur", "error");
    }
  };

  const importFile = async (file: File) => {
    if (!effectiveCampaign) {
      notify("Sélectionnez d'abord une campagne cible", "error");
      return;
    }
    setImporting(true);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("campaignId", effectiveCampaign);
      const data = await api.post<{ ok: true; count: number; items: ImportRow[] }>("/api/recipients/import", form);
      setImportRows(data.items);
      setImportSummary(null);
      notify(`${data.count} ligne(s) détectée(s) dans le fichier`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Import impossible", "error");
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const commitImport = async () => {
    if (!importRows?.length || !effectiveCampaign) return;
    setImporting(true);
    try {
      const data = await api.post<{ inserted: number; duplicates: unknown[]; invalid: unknown[] }>(
        "/api/recipients/bulk",
        { campaignId: effectiveCampaign, items: importRows, allowDuplicate: allowDuplicates },
      );
      setImportSummary({
        inserted: data.inserted,
        duplicates: data.duplicates.length,
        invalid: data.invalid.length,
      });
      setImportRows(null);
      notify(`${data.inserted} destinataire(s) importé(s)`);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Import impossible", "error");
    } finally {
      setImporting(false);
    }
  };

  const exportCsv = () => {
    if (!effectiveCampaign) return;
    window.open(`/api/campaigns/${effectiveCampaign}/export`, "_blank");
  };

  const stats = useMemo(() => {
    return {
      total: rows.length,
      viewed: rows.filter((row) => row.viewStatus === "viewed").length,
      shared: rows.filter((row) => row.shareStatus === "shared").length,
      prepared: rows.filter((row) => row.shareStatus === "prepared" || row.shareStatus === "shared").length,
      pending: rows.filter((row) => row.viewStatus === "not_viewed").length,
    };
  }, [rows]);

  return (
    <div>
      {element}

      {/* Barre d'outils */}
      <div className="panel mb-5 flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-[200px] flex-1">
          <span className="label">Recherche</span>
          <div className="relative">
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cream/40" />
            <input
              className="input pl-9"
              placeholder="Prénom, nom, numéro ou identifiant…"
              value={q}
              onChange={(event) => setQ(event.target.value)}
            />
          </div>
        </div>

        {!lockCampaign ? (
          <div className="min-w-[200px]">
            <span className="label">Campagne</span>
            <select className="select" value={selectedCampaign} onChange={(event) => setSelectedCampaign(event.target.value)}>
              {campaigns.length === 0 ? <option value="">Aucune campagne</option> : null}
              {campaigns.map((campaign) => (
                <option key={campaign.id} value={campaign.id}>
                  {campaign.name} ({campaign.year})
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div>
          <span className="label">Statut de partage</span>
          <select className="select" value={shareFilter} onChange={(event) => setShareFilter(event.target.value)}>
            <option value="">Tous</option>
            <option value="generated">Lien généré</option>
            <option value="prepared">Message préparé</option>
            <option value="shared">Partagé</option>
          </select>
        </div>

        <div>
          <span className="label">Consultation</span>
          <select className="select" value={viewFilter} onChange={(event) => setViewFilter(event.target.value)}>
            <option value="">Tous</option>
            <option value="viewed">Carte consultée</option>
            <option value="not_viewed">Non consultée</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => fileRef.current?.click()} disabled={importing}>
            {importing ? <Spinner className="h-4 w-4" /> : <Icon name="upload" className="h-4 w-4" />}
            Importer CSV / Excel
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.xlsx,.xls,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void importFile(file);
            }}
          />
          <button type="button" className="btn btn-ghost" onClick={exportCsv}>
            <Icon name="download" className="h-4 w-4" /> Exporter
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => void generateLinks()}>
            <Icon name="link" className="h-4 w-4" /> Générer les liens
          </button>
          <button
            type="button"
            className="btn btn-gold"
            onClick={() => setEditing("new")}
            disabled={!effectiveCampaign}
          >
            <Icon name="plus" className="h-4 w-4" /> Ajouter une personne
          </button>
        </div>
      </div>

      {/* Bandeau de statistiques + sélection */}
      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-cream/60">
        <span className="badge badge-gold">{stats.total} destinataire(s)</span>
        <span className="badge badge-green">{stats.viewed} carte(s) consultée(s)</span>
        <span className="badge badge-blue">{stats.prepared} message(s) préparé(s)</span>
        <span className="badge badge-green">{stats.shared} partagé(s)</span>
        <span className="badge badge-red">{stats.pending} non ouvert(s)</span>
        {selection.size ? (
          <span className="ml-auto flex items-center gap-2">
            <span className="badge badge-gold">{selection.size} sélectionné(s)</span>
            <button type="button" className="btn btn-danger btn-sm" onClick={() => void bulkDelete()}>
              <Icon name="trash" className="h-4 w-4" /> Supprimer la sélection
            </button>
          </span>
        ) : null}
      </div>

      {/* Tableau */}
      {loading ? (
        <div className="panel flex items-center justify-center gap-3 py-16 text-cream/60">
          <Spinner className="h-5 w-5" /> Chargement des destinataires…
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon="users"
          title="Aucun destinataire"
          description={
            effectiveCampaign
              ? "Ajoutez une personne manuellement ou importez une liste CSV / Excel (colonnes : Prenom, Nom, WhatsApp, Message)."
              : "Créez d'abord une campagne, puis ajoutez vos destinataires."
          }
          action={
            effectiveCampaign ? (
              <>
                <button type="button" className="btn btn-gold" onClick={() => setEditing("new")}>
                  <Icon name="plus" className="h-4 w-4" /> Ajouter une personne
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => fileRef.current?.click()}>
                  <Icon name="upload" className="h-4 w-4" /> Importer une liste
                </button>
              </>
            ) : null
          }
        />
      ) : (
        <div className="panel overflow-hidden">
          <div className="scroll-slim max-h-[62vh] overflow-auto">
            <table className="table-vino">
              <thead>
                <tr>
                  <th className="w-10">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-gold-400"
                      checked={selection.size === rows.length && rows.length > 0}
                      onChange={toggleAll}
                      aria-label="Tout sélectionner"
                    />
                  </th>
                  <th>Destinataire</th>
                  <th>WhatsApp</th>
                  <th>Verset attribué</th>
                  <th>Statuts</th>
                  <th>Lien individuel</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const link = row.publicUrl ?? row.link ?? "";
                  const isDuplicate = duplicateNumbers.has(row.whatsapp);
                  return (
                    <tr key={row.id} className={selection.has(row.id) ? "bg-gold-400/8" : undefined}>
                      <td>
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-gold-400"
                          checked={selection.has(row.id)}
                          onChange={() => toggle(row.id)}
                          aria-label={`Sélectionner ${row.firstName}`}
                        />
                      </td>
                      <td>
                        <div className="flex items-center gap-3">
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-gold-400/25 bg-gold-400/10 text-xs font-semibold text-gold-200">
                            {initials(row.firstName, row.lastName)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-cream">
                              {row.firstName} {row.lastName}
                            </p>
                            <p className="truncate text-xs text-cream/45">
                              {row.internalCode} · {row.campaignName}
                              {row.personalMessage ? " · message personnel" : ""}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <p className="text-sm text-cream/85">{prettyPhone(row.whatsapp)}</p>
                        {isDuplicate ? (
                          <span className="badge badge-red mt-1">
                            <Icon name="alert" className="h-3 w-3" /> Numéro en double
                          </span>
                        ) : null}
                      </td>
                      <td className="max-w-[260px]">
                        {row.verse ? (
                          <>
                            <p className="truncate text-sm text-gold-200">{row.verse.reference}</p>
                            <p className="truncate text-xs text-cream/45">{row.verse.text}</p>
                          </>
                        ) : (
                          <span className="text-xs text-cream/40">Non attribué</span>
                        )}
                      </td>
                      <td>
                        <div className="flex flex-col items-start gap-1">
                          <StatusBadge status={row.shareStatus} />
                          <StatusBadge status={row.viewStatus} />
                          {row.viewCount > 0 ? (
                            <span className="text-[0.68rem] text-cream/45">
                              {row.viewCount} ouverture(s) · {formatDate(row.lastViewedAt)}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="max-w-[220px]">
                        <div className="flex items-center gap-1">
                          <code className="truncate rounded bg-white/5 px-2 py-1 text-[0.7rem] text-cream/70">{link}</code>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm !px-2"
                            onClick={() => void copy(link, "Lien")}
                            aria-label="Copier le lien"
                          >
                            <Icon name="copy" className="h-3.5 w-3.5" />
                          </button>
                          <a
                            href={link}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-ghost btn-sm !px-2"
                            aria-label="Ouvrir la carte"
                          >
                            <Icon name="external" className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      </td>
                      <td>
                        <div className="flex flex-wrap items-center justify-end gap-1">
                          <button
                            type="button"
                            className="btn btn-outline-gold btn-sm"
                            disabled={waBusy === row.id}
                            onClick={() => void prepareWhatsapp(row)}
                          >
                            {waBusy === row.id ? <Spinner className="h-3.5 w-3.5" /> : <Icon name="whatsapp" className="h-3.5 w-3.5" />}
                            WhatsApp
                          </button>
                          <button type="button" className="btn btn-ghost btn-sm !px-2" onClick={() => setEditing(row)} aria-label="Modifier">
                            <Icon name="edit" className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" className="btn btn-ghost btn-sm !px-2" onClick={() => void remove(row)} aria-label="Supprimer">
                            <Icon name="trash" className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Ajout / modification */}
      {editing ? (
        <RecipientFormModal
          campaigns={campaigns}
          defaultCampaignId={effectiveCampaign}
          recipient={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(message) => {
            setEditing(null);
            notify(message);
            void load();
          }}
        />
      ) : null}

      {/* Message WhatsApp préparé */}
      <Modal
        open={Boolean(wa)}
        onClose={() => setWa(null)}
        title={`Message WhatsApp — ${wa?.recipient.firstName ?? ""}`}
        wide
        footer={
          wa ? (
            <>
              <button type="button" className="btn btn-ghost" onClick={() => void copy(wa.message, "Message")}>
                <Icon name="copy" className="h-4 w-4" /> Copier le message
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => void copy(wa.link, "Lien")}>
                <Icon name="link" className="h-4 w-4" /> Copier le lien
              </button>
              <a className="btn btn-ghost" href={wa.link} target="_blank" rel="noreferrer">
                <Icon name="external" className="h-4 w-4" /> Voir la carte
              </a>
              <a
                className="btn btn-gold"
                href={wa.waLink}
                target="_blank"
                rel="noreferrer"
                onClick={() => notify("WhatsApp ouvert : envoyez le message, puis confirmez le partage")}
              >
                <Icon name="whatsapp" className="h-4 w-4" /> Ouvrir dans WhatsApp
              </a>
              <button
                type="button"
                className="btn btn-outline-gold"
                onClick={() => wa && void markShared(wa.recipient)}
              >
                <Icon name="check" className="h-4 w-4" /> J'ai partagé
              </button>
            </>
          ) : null
        }
      >
        {wa ? (
          <div className="space-y-4">
            <div className="panel-soft p-4">
              <p className="label">Message préparé</p>
              <pre className="scroll-slim max-h-56 overflow-auto whitespace-pre-wrap font-sans text-sm leading-relaxed text-cream/90">
                {wa.message}
              </pre>
            </div>
            <p className="flex items-start gap-2 rounded-lg border border-gold-400/25 bg-gold-400/8 px-3 py-2 text-xs leading-relaxed text-gold-100/85">
              <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0" />
              La distribution est manuelle : l'application ouvre WhatsApp avec le message pré-rempli. Le statut
              « partagé » est une déclaration de l'administrateur et ne constitue pas une confirmation technique de
              remise par WhatsApp.
            </p>
          </div>
        ) : null}
      </Modal>

      {/* Prévisualisation d'import */}
      <Modal
        open={Boolean(importRows) || Boolean(importSummary)}
        onClose={() => {
          setImportRows(null);
          setImportSummary(null);
        }}
        title={importSummary ? "Import terminé" : "Contrôle du fichier importé"}
        wide
        footer={
          importRows ? (
            <>
              <label className="mr-auto flex items-center gap-2 text-xs text-cream/60">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-gold-400"
                  checked={allowDuplicates}
                  onChange={(event) => setAllowDuplicates(event.target.checked)}
                />
                Autoriser les numéros en double
              </label>
              <button type="button" className="btn btn-ghost" onClick={() => setImportRows(null)}>
                Annuler
              </button>
              <button type="button" className="btn btn-gold" disabled={importing} onClick={() => void commitImport()}>
                {importing ? <Spinner className="h-4 w-4" /> : <Icon name="check" className="h-4 w-4" />}
                Importer {importRows.length} destinataire(s)
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-gold"
              onClick={() => {
                setImportSummary(null);
                void load();
              }}
            >
              Fermer
            </button>
          )
        }
      >
        {importSummary ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="panel-soft p-4 text-center">
              <p className="serif text-3xl text-gold-200">{importSummary.inserted}</p>
              <p className="text-xs text-cream/55">Importé(s)</p>
            </div>
            <div className="panel-soft p-4 text-center">
              <p className="serif text-3xl text-cream">{importSummary.duplicates}</p>
              <p className="text-xs text-cream/55">Numéros en double ignorés</p>
            </div>
            <div className="panel-soft p-4 text-center">
              <p className="serif text-3xl text-rose-300">{importSummary.invalid}</p>
              <p className="text-xs text-cream/55">Lignes invalides</p>
            </div>
          </div>
        ) : null}

        {importRows ? (
          <div className="scroll-slim max-h-80 overflow-auto rounded-xl border border-white/10">
            <table className="table-vino">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Prénom</th>
                  <th>Nom</th>
                  <th>WhatsApp</th>
                  <th>Message personnel</th>
                </tr>
              </thead>
              <tbody>
                {importRows.slice(0, 200).map((row, index) => (
                  <tr key={`${row.firstName}-${index}`}>
                    <td className="text-cream/40">{index + 1}</td>
                    <td className="text-cream">{row.firstName || <span className="text-rose-300">—</span>}</td>
                    <td className="text-cream/80">{row.lastName}</td>
                    <td className="text-cream/80">{row.whatsapp}</td>
                    <td className="max-w-[240px] truncate text-cream/60">{row.personalMessage}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {importRows && importRows.length > 200 ? (
          <p className="mt-2 text-xs text-cream/50">… {importRows.length - 200} ligne(s) supplémentaire(s) non affichée(s).</p>
        ) : null}
      </Modal>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Formulaire destinataire                                            */
/* ------------------------------------------------------------------ */

function RecipientFormModal({
  recipient,
  campaigns,
  defaultCampaignId,
  onClose,
  onSaved,
}: {
  recipient: ClientRecipient | null;
  campaigns: CampaignOption[];
  defaultCampaignId: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [firstName, setFirstName] = useState(recipient?.firstName ?? "");
  const [lastName, setLastName] = useState(recipient?.lastName ?? "");
  const [whatsapp, setWhatsapp] = useState(recipient ? prettyPhone(recipient.whatsapp) : "");
  const [personalMessage, setPersonalMessage] = useState(recipient?.personalMessage ?? "");
  const [campaign, setCampaign] = useState(recipient?.campaignId ?? defaultCampaignId ?? campaigns[0]?.id ?? "");
  const [internalCode, setInternalCode] = useState(recipient?.internalCode ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { notify, element } = useToast();
  const words = countWords(personalMessage);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (recipient) {
        await api.patch(`/api/recipients/${recipient.id}`, {
          firstName,
          lastName,
          whatsapp,
          personalMessage,
          internalCode,
        });
        onSaved("Destinataire mis à jour");
      } else {
        await api.post("/api/recipients", {
          campaignId: campaign,
          firstName,
          lastName,
          whatsapp,
          personalMessage,
          internalCode,
        });
        onSaved("Destinataire ajouté, lien généré automatiquement");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Enregistrement impossible";
      setError(message);
      notify(message, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={recipient ? `Modifier ${recipient.firstName} ${recipient.lastName}` : "Ajouter un destinataire"}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" form="recipient-form" className="btn btn-gold" disabled={busy}>
            {busy ? <Spinner className="h-4 w-4" /> : <Icon name="check" className="h-4 w-4" />}
            {recipient ? "Enregistrer" : "Ajouter et générer le lien"}
          </button>
        </>
      }
    >
      {element}
      <form id="recipient-form" className="space-y-4" onSubmit={submit}>
        {!recipient ? (
          <Field label="Campagne associée">
            <select className="select" value={campaign} onChange={(event) => setCampaign(event.target.value)} required>
              {campaigns.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name} ({option.year})
                </option>
              ))}
            </select>
          </Field>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Prénom *">
            <input className="input" value={firstName} onChange={(event) => setFirstName(event.target.value)} required minLength={2} />
          </Field>
          <Field label="Nom">
            <input className="input" value={lastName} onChange={(event) => setLastName(event.target.value)} />
          </Field>
        </div>

        <Field
          label="Numéro WhatsApp (indicatif international) *"
          hint="Format accepté : +229 01 97 45 12 03, 00229..., ou numéro local complété automatiquement avec l'indicatif par défaut."
        >
          <input className="input" value={whatsapp} onChange={(event) => setWhatsapp(event.target.value)} placeholder="+229 01 97 45 12 03" required />
        </Field>

        <Field
          label="Identifiant interne (facultatif)"
          hint="Laissez vide pour une numérotation automatique (VN-ANNÉE-0001)."
        >
          <input className="input" value={internalCode} onChange={(event) => setInternalCode(event.target.value)} placeholder="VN-2026-0001" />
        </Field>

        <Field
          label="Message personnel facultatif"
          hint={`${words} / ${MAX_MESSAGE_WORDS} mots — il s'ajoute au message général de la campagne sur la carte.`}
          error={words > MAX_MESSAGE_WORDS ? `Limite dépassée de ${words - MAX_MESSAGE_WORDS} mot(s).` : null}
        >
          <textarea
            className="textarea min-h-28"
            value={personalMessage}
            onChange={(event) => setPersonalMessage(event.target.value)}
            placeholder="Un mot personnalisé pour cette personne…"
          />
        </Field>

        {error ? (
          <p className="flex items-start gap-2 rounded-lg border border-red-400/30 bg-red-950/40 px-3 py-2 text-sm text-red-200">
            <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
