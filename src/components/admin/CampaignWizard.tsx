"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Field, Icon, ProgressBar, SectionTitle, Spinner, useToast } from "@/components/ui";
import { StarField } from "@/components/StarField";
import { api } from "@/lib/client-api";
import type { ClientAsset, ClientCampaign } from "@/lib/client-types";
import { THEMES, BIBLE_TRANSLATIONS } from "@/lib/verse-bank";
import { DEFAULT_WHATSAPP_TEMPLATE } from "@/lib/whatsapp";
import {
  MAX_MESSAGE_WORDS,
  countWords,
  cn,
  formatDate,
  parseInputDateTime,
  toInputDateTime,
  clientDateTimeToIso,
  getUserTimeZone,
} from "@/lib/utils";

const STEPS = [
  { id: 1, label: "Informations générales", icon: "campaign" as const },
  { id: 2, label: "Médias", icon: "media" as const },
  { id: 3, label: "Message de vœux", icon: "edit" as const },
  { id: 4, label: "Parole biblique", icon: "book" as const },
  { id: 5, label: "Aperçu et publication", icon: "sparkles" as const },
];

type FormState = {
  name: string;
  year: number;
  senderName: string;
  signature: string;
  startDate: string;
  endDate: string;
  hasEndExpiry: boolean; // Si faux : lien illimité sans expiration
  timeZone: string;
  defaultMessage: string;
  whatsappTemplate: string;
  mediaMode: "photo" | "video" | "both";
  photoAssetId: string;
  videoAssetId: string;
  audioAssetId: string;
  logoAssetId: string;
  themes: string[];
  autoVerse: boolean;
  verseTranslation: string;
  backgroundStyle: string;
  accentColor: string;
  status: "draft" | "active" | "closed";
};

const EMPTY: FormState = {
  name: "",
  year: new Date().getFullYear() + 1,
  senderName: "",
  signature: "",
  startDate: "",
  endDate: "",
  hasEndExpiry: false, // Par défaut : liens permanents, aucune expiration prématurée
  timeZone: "Africa/Porto-Novo",
  defaultMessage: "",
  whatsappTemplate: DEFAULT_WHATSAPP_TEMPLATE,
  mediaMode: "photo",
  photoAssetId: "",
  videoAssetId: "",
  audioAssetId: "",
  logoAssetId: "",
  themes: ["esperance", "renouveau", "paix"],
  autoVerse: true,
  verseTranslation: "Louis Segond 1910 (domaine public)",
  backgroundStyle: "nuit-etoilee",
  accentColor: "#eec364",
  status: "draft",
};

export function CampaignWizard({
  campaign,
  defaults,
}: {
  campaign?: ClientCampaign | null;
  defaults?: { senderName: string; signature: string };
}) {
  const router = useRouter();
  const { notify, element } = useToast();
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [assets, setAssets] = useState<ClientAsset[]>([]);
  const [verseCounts, setVerseCounts] = useState<Record<string, number>>({});
  const [form, setForm] = useState<FormState>(() => {
    const tz = getUserTimeZone();
    if (campaign) {
      return {
        ...EMPTY,
        ...campaign,
        timeZone: campaign.timeZone || tz,
        hasEndExpiry: campaign.hasEndExpiry ?? Boolean(campaign.endDate),
        startDate: toInputDateTime(campaign.startDate),
        endDate: toInputDateTime(campaign.endDate),
        photoAssetId: campaign.photoAssetId ?? "",
        videoAssetId: campaign.videoAssetId ?? "",
        audioAssetId: campaign.audioAssetId ?? "",
        logoAssetId: campaign.logoAssetId ?? "",
      };
    }
    return {
      ...EMPTY,
      timeZone: tz,
      senderName: defaults?.senderName ?? "",
      signature: defaults?.signature ?? "",
      name: `Vœux ${new Date().getFullYear() + 1} — VINO-ESVI`,
    };
  });

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const loadLibrary = useCallback(async () => {
    try {
      const data = await api.get<{ assets: ClientAsset[] }>("/api/media");
      setAssets(data.assets);
      const counts: Record<string, number> = {};
      const versesData = await api.get<{ verses: Array<{ theme: string }> }>("/api/verses");
      versesData.verses.forEach((verse) => {
        counts[verse.theme] = (counts[verse.theme] ?? 0) + 1;
      });
      setVerseCounts(counts);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur de chargement", "error");
    }
  }, [notify]);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  const words = countWords(form.defaultMessage);
  const images = assets.filter((asset) => asset.kind === "image");
  const videos = assets.filter((asset) => asset.kind === "video");
  const audios = assets.filter((asset) => asset.kind === "audio");
  const logos = assets.filter((asset) => asset.kind === "logo" || asset.kind === "image");

  const selectedPhoto = assets.find((asset) => asset.id === form.photoAssetId) ?? null;
  const selectedAudio = assets.find((asset) => asset.id === form.audioAssetId) ?? null;
  const selectedLogo = assets.find((asset) => asset.id === form.logoAssetId) ?? null;

  const availableVerses = useMemo(
    () => form.themes.reduce((total, theme) => total + (verseCounts[theme] ?? 0), 0),
    [form.themes, verseCounts],
  );

  const errors = useMemo(() => {
    const list: Record<string, string> = {};
    if (form.name.trim().length < 3) list.name = "Nom de campagne obligatoire (3 caractères minimum).";
    if (words > MAX_MESSAGE_WORDS) list.message = `Message de ${words} mots : la limite est de ${MAX_MESSAGE_WORDS} mots.`;
    const start = parseInputDateTime(form.startDate);
    const end = form.hasEndExpiry ? parseInputDateTime(form.endDate) : null;
    if (form.hasEndExpiry && !form.endDate) {
      list.endDate = "Veuillez renseigner la date et l'heure d'expiration, ou désactivez l'expiration.";
    } else if (start && end && end <= start) {
      list.endDate = "La date d'expiration doit être postérieure à la date de début.";
    }
    if (form.mediaMode !== "video" && !form.photoAssetId) list.photo = "Sélectionnez une photographie (ou passez en mode vidéo seule).";
    if (form.mediaMode !== "photo" && !form.videoAssetId) list.video = "Sélectionnez une vidéo (ou passez en mode photo seule).";
    if (form.autoVerse && form.themes.length === 0) list.themes = "Choisissez au moins un thème biblique.";
    if (form.autoVerse && availableVerses === 0) list.verses = "Aucun verset disponible pour ces thèmes : ajoutez-en dans la banque.";
    return list;
  }, [availableVerses, form, words]);

  const upload = async (file: File, kind: "image" | "video" | "audio" | "logo") => {
    setBusy(true);
    try {
      const data = new FormData();
      data.set("file", file);
      data.set("kind", kind);
      data.set("title", file.name.replace(/\.[^.]+$/, ""));
      const result = await api.post<{ asset: ClientAsset; report: string[] }>("/api/media", data);
      setAssets((prev) => [result.asset, ...prev]);
      if (kind === "image") set("photoAssetId", result.asset.id);
      if (kind === "video") set("videoAssetId", result.asset.id);
      if (kind === "audio") set("audioAssetId", result.asset.id);
      if (kind === "logo") set("logoAssetId", result.asset.id);
      notify(`Fichier contrôlé et enregistré : ${result.asset.title}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Contrôle du fichier échoué", "error");
    } finally {
      setBusy(false);
    }
  };

  const addByUrl = async (
    url: string,
    title: string,
    kind: "image" | "video" | "audio" | "logo",
  ) => {
    setBusy(true);
    try {
      const result = await api.post<{ asset: ClientAsset; report: string[] }>("/api/media", {
        url,
        title,
        kind,
      });
      setAssets((prev) => [result.asset, ...prev]);
      if (kind === "image") set("photoAssetId", result.asset.id);
      if (kind === "video") set("videoAssetId", result.asset.id);
      if (kind === "audio") set("audioAssetId", result.asset.id);
      if (kind === "logo") set("logoAssetId", result.asset.id);
      notify(`Média « ${result.asset.title} » ajouté par URL et sélectionné`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Ajout impossible", "error");
    } finally {
      setBusy(false);
    }
  };

  const deleteMedia = async (assetId: string, assetTitle: string) => {
    if (
      !window.confirm(
        `Supprimer définitivement « ${assetTitle} » de la bibliothèque de médias ?`,
      )
    )
      return;
    try {
      await api.del(`/api/media/${assetId}`);
      setAssets((prev) => prev.filter((a) => a.id !== assetId));
      if (form.photoAssetId === assetId) set("photoAssetId", "");
      if (form.videoAssetId === assetId) set("videoAssetId", "");
      if (form.audioAssetId === assetId) set("audioAssetId", "");
      if (form.logoAssetId === assetId) set("logoAssetId", "");
      notify(`« ${assetTitle} » supprimé de la bibliothèque`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur de suppression", "error");
    }
  };

  const submit = async () => {
    if (Object.keys(errors).length) {
      notify(Object.values(errors)[0], "error");
      const firstKey = Object.keys(errors)[0];
      if (["name", "startDate", "endDate"].includes(firstKey)) setStep(1);
      else if (["photo", "video"].includes(firstKey)) setStep(2);
      else if (firstKey === "message") setStep(3);
      else if (["themes", "verses"].includes(firstKey)) setStep(4);
      return;
    }
    setSaving(true);
    try {
      const tz = getUserTimeZone();
      const payload = {
        ...form,
        timeZone: tz,
        hasEndExpiry: form.hasEndExpiry,
        startDate: form.startDate ? clientDateTimeToIso(form.startDate) : null,
        endDate: form.hasEndExpiry && form.endDate ? clientDateTimeToIso(form.endDate) : null,
        photoAssetId: form.photoAssetId || null,
        videoAssetId: form.videoAssetId || null,
        audioAssetId: form.audioAssetId || null,
        logoAssetId: form.logoAssetId || null,
      };
      if (campaign) {
        await api.patch(`/api/campaigns/${campaign.id}`, payload);
        notify("Campagne mise à jour");
        router.push(`/admin/campaigns/${campaign.id}`);
      } else {
        const data = await api.post<{ campaign: ClientCampaign }>("/api/campaigns", payload);
        notify("Campagne créée : ajoutez maintenant vos destinataires");
        router.push(`/admin/campaigns/${data.campaign.id}`);
      }
      router.refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Enregistrement impossible", "error");
    } finally {
      setSaving(false);
    }
  };

  const canNext = step === 1 ? !errors.name : step === 3 ? !errors.message : step === 4 ? !errors.themes && !errors.verses : true;

  return (
    <div>
      {element}
      <SectionTitle
        title={campaign ? "Modifier la campagne" : "Nouvelle campagne de vœux"}
        subtitle="Cinq étapes : informations générales, médias contrôlés, message (300 mots maximum), sélection automatique des versets, aperçu et publication."
        icon={campaign ? "edit" : "plus"}
        action={
          campaign ? (
            <a className="btn btn-ghost" href={`/admin/campaigns/${campaign.id}`}>
              <Icon name="arrowLeft" className="h-4 w-4" /> Retour à la campagne
            </a>
          ) : null
        }
      />

      {/* Fil d'étapes */}
      <ol className="panel mb-6 flex flex-wrap gap-1 p-2">
        {STEPS.map((item) => (
          <li key={item.id} className="min-w-[150px] flex-1">
            <button
              type="button"
              onClick={() => setStep(item.id)}
              className={cn(
                "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs transition-colors",
                step === item.id
                  ? "bg-gold-400/15 text-gold-100 ring-1 ring-gold-400/40"
                  : "text-cream/55 hover:bg-white/5 hover:text-cream",
              )}
            >
              <span
                className={cn(
                  "grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[0.65rem]",
                  step === item.id ? "border-gold-400/60 bg-gold-400/20 text-gold-100" : "border-white/15 text-cream/60",
                )}
              >
                {item.id}
              </span>
              <span className="truncate">{item.label}</span>
            </button>
          </li>
        ))}
      </ol>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="panel p-6">
          {/* ---------- Étape 1 ---------- */}
          {step === 1 ? (
            <div className="space-y-5">
              <h2 className="serif text-2xl text-cream">Informations générales</h2>
              <Field label="Nom de la campagne *" error={errors.name}>
                <input className="input" value={form.name} onChange={(event) => set("name", event.target.value)} placeholder="Vœux de Nouvel An 2027" />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Année concernée *">
                  <input
                    className="input"
                    type="number"
                    min={1990}
                    max={2200}
                    value={form.year}
                    onChange={(event) => set("year", Number(event.target.value))}
                  />
                </Field>
                <Field label="Nom de l'expéditeur *">
                  <input className="input" value={form.senderName} onChange={(event) => set("senderName", event.target.value)} placeholder="Guy Landry Toukpo-Berger" />
                </Field>
              </div>
              <Field label="Signature personnalisée" hint="Affichée sous le nom de l'expéditeur sur la carte.">
                <input className="input" value={form.signature} onChange={(event) => set("signature", event.target.value)} placeholder="Ministère VINO-ESVI — Vie Nouvelle Espérance Vivante" />
              </Field>
              <div className="rounded-xl border border-gold-400/25 bg-gold-400/5 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-gold-200">
                    Programmation & Fuseau horaire
                  </p>
                  <span className="badge badge-gold text-[0.68rem]">
                    Fuseau détecté : {form.timeZone}
                  </span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Date et heure d'activation de la campagne"
                    hint="L'heure programmée reste strictement identique après enregistrement, sans décalage automatique."
                  >
                    <input
                      className="input text-xs"
                      type="datetime-local"
                      value={form.startDate}
                      onChange={(event) => set("startDate", event.target.value)}
                    />
                  </Field>

                  <div>
                    <label className="flex items-center gap-2 cursor-pointer mb-2">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-gold-400 rounded cursor-pointer"
                        checked={form.hasEndExpiry}
                        onChange={(e) => set("hasEndExpiry", e.target.checked)}
                      />
                      <span className="text-xs font-semibold text-cream">
                        Ajouter une date de clôture de la campagne
                      </span>
                    </label>

                    {form.hasEndExpiry ? (
                      <Field
                        label="Date et heure de clôture de la campagne"
                        error={errors.endDate}
                        hint="À partir de cette date et heure précise, la campagne sera clôturée et les liens afficheront le message de clôture."
                      >
                        <input
                          className="input text-xs"
                          type="datetime-local"
                          value={form.endDate}
                          onChange={(event) => set("endDate", event.target.value)}
                        />
                      </Field>
                    ) : (
                      <p className="rounded-lg bg-black/30 p-2.5 text-[0.72rem] leading-relaxed text-emerald-200 border border-emerald-400/20">
                        ✓ <strong>Campagne permanente (sans date de clôture) :</strong> Vos liens restent valides en permanence, sur tous les téléphones cellulaires (Android, iPhone, etc.), sans aucune interruption.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <Field
                label="Statut de la campagne"
                hint="Une campagne « Active » est accessible immédiatement par tous les destinataires possédant leur lien."
              >
                <div className="flex flex-wrap gap-2">
                  {(["draft", "active", "closed"] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => set("status", status)}
                      className={cn("btn btn-sm", form.status === status ? "btn-gold" : "btn-ghost")}
                    >
                      {status === "draft" ? "Brouillon" : status === "active" ? "Active (ouverte à tous)" : "Clôturée (liens fermés)"}
                    </button>
                  ))}
                </div>
              </Field>
            </div>
          ) : null}

          {/* ---------- Étape 2 ---------- */}
          {step === 2 ? (
            <div className="space-y-6">
              <div>
                <h2 className="serif text-2xl text-cream">Médias de la carte</h2>
                <p className="mt-1 text-sm text-cream/55">
                  Choisissez de présenter une photo seule, une vidéo seule, ou les deux ensemble. Chaque fichier est
                  contrôlé (extension, type MIME, taille, signature binaire) avant enregistrement.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {([
                  { value: "photo", label: "Photo seule", icon: "image" as const },
                  { value: "video", label: "Vidéo seule", icon: "video" as const },
                  { value: "both", label: "Photo + vidéo", icon: "sparkles" as const },
                ] as const).map((mode) => (
                  <button
                    key={mode.value}
                    type="button"
                    onClick={() => set("mediaMode", mode.value)}
                    className={cn("btn btn-sm", form.mediaMode === mode.value ? "btn-gold" : "btn-ghost")}
                  >
                    <Icon name={mode.icon} className="h-4 w-4" /> {mode.label}
                  </button>
                ))}
              </div>

              <MediaPicker
                title="Photographie"
                icon="image"
                assets={images}
                selectedId={form.photoAssetId}
                onSelect={(id) => set("photoAssetId", id)}
                onUpload={(file) => void upload(file, "image")}
                onAddByUrl={(url, title) => addByUrl(url, title, "image")}
                onDeleteMedia={deleteMedia}
                busy={busy}
                error={errors.photo}
                accept="image/*"
                urlPlaceholder="https://.../photo.jpg ou /images/photo.jpg"
              />

              {form.mediaMode !== "photo" ? (
                <MediaPicker
                  title="Vidéo"
                  icon="video"
                  assets={videos}
                  selectedId={form.videoAssetId}
                  onSelect={(id) => set("videoAssetId", id)}
                  onUpload={(file) => void upload(file, "video")}
                  onAddByUrl={(url, title) => addByUrl(url, title, "video")}
                  onDeleteMedia={deleteMedia}
                  busy={busy}
                  error={errors.video}
                  accept="video/*"
                  urlPlaceholder="https://.../video.mp4 ou /videos/video.mp4"
                />
              ) : null}

              <MediaPicker
                title="Musique de fond"
                icon="music"
                assets={audios}
                selectedId={form.audioAssetId}
                onSelect={(id) => set("audioAssetId", id)}
                onUpload={(file) => void upload(file, "audio")}
                onAddByUrl={(url, title) => addByUrl(url, title, "audio")}
                onDeleteMedia={deleteMedia}
                busy={busy}
                accept="audio/*"
                urlPlaceholder="https://.../chanson.mp3 ou /audio/chanson.mp3"
                optional
              />

              <MediaPicker
                title="Logo affiché sur la carte"
                icon="star"
                assets={logos}
                selectedId={form.logoAssetId}
                onSelect={(id) => set("logoAssetId", id)}
                onUpload={(file) => void upload(file, "logo")}
                onAddByUrl={(url, title) => addByUrl(url, title, "logo")}
                onDeleteMedia={deleteMedia}
                busy={busy}
                accept="image/*"
                urlPlaceholder="https://.../logo.png ou /branding/vino-esvi-logo.png"
                optional
              />

              <p className="text-xs text-cream/45">
                Bibliothèque : {images.length} image(s), {videos.length} vidéo(s), {audios.length} audio(s). Gérez vos
                fichiers dans <a className="text-gold-300 underline" href="/admin/medias">Bibliothèque multimédia</a>.
              </p>
            </div>
          ) : null}

          {/* ---------- Étape 3 ---------- */}
          {step === 3 ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="serif text-2xl text-cream">Message de vœux</h2>
                  <p className="mt-1 text-sm text-cream/55">Message commun à tous les destinataires de la campagne.</p>
                </div>
                <div className="text-right">
                  <p className={cn("serif text-2xl", words > MAX_MESSAGE_WORDS ? "text-rose-300" : "text-gold-200")}>
                    {words}
                    <span className="text-base text-cream/45"> / {MAX_MESSAGE_WORDS} mots</span>
                  </p>
                </div>
              </div>
              <ProgressBar value={Math.min(100, Math.round((words / MAX_MESSAGE_WORDS) * 100))} />
              <Field label="Message *" error={errors.message}>
                <textarea
                  className="textarea min-h-56 leading-relaxed"
                  value={form.defaultMessage}
                  onChange={(event) => set("defaultMessage", event.target.value)}
                  placeholder="Bien-aimé(e), en cette saison nouvelle…"
                />
              </Field>

              <div className="border-t border-white/8 pt-5">
                <h3 className="serif text-xl text-cream">Modèle du message WhatsApp</h3>
                <p className="mt-1 text-xs text-cream/50">
                  Jetons disponibles : <code className="text-gold-200">{"{prenom} {nom} {lien} {expediteur} {annee} {campagne} {verset} {reference} {message}"}</code>
                </p>
                <textarea
                  className="textarea mt-3 min-h-32"
                  value={form.whatsappTemplate}
                  onChange={(event) => set("whatsappTemplate", event.target.value)}
                />
                <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={() => set("whatsappTemplate", DEFAULT_WHATSAPP_TEMPLATE)}>
                  <Icon name="refresh" className="h-3.5 w-3.5" /> Modèle par défaut
                </button>
              </div>
            </div>
          ) : null}

          {/* ---------- Étape 4 ---------- */}
          {step === 4 ? (
            <div className="space-y-5">
              <div>
                <h2 className="serif text-2xl text-cream">Parole biblique automatique</h2>
                <p className="mt-1 text-sm text-cream/55">
                  L'application identifie les thèmes de la campagne, choisit un verset approprié, l'associe à chaque
                  destinataire et le conserve identique à chaque consultation du lien.
                </p>
              </div>

              <label className="panel-soft flex items-start gap-3 p-4">
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 accent-gold-400"
                  checked={form.autoVerse}
                  onChange={(event) => set("autoVerse", event.target.checked)}
                />
                <span>
                  <span className="block text-sm text-cream">Activer la sélection automatique des versets</span>
                  <span className="mt-0.5 block text-xs text-cream/55">
                    Répartition anti-répétition : les versets déjà attribués dans la campagne sont évités tant que la
                    banque le permet.
                  </span>
                </span>
              </label>

              <div>
                <span className="label">Thèmes associés à la campagne</span>
                {errors.themes ? <p className="mb-2 text-xs text-rose-300">{errors.themes}</p> : null}
                <div className="flex flex-wrap gap-2">
                  {THEMES.map((theme) => {
                    const active = form.themes.includes(theme.id);
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() =>
                          set(
                            "themes",
                            active ? form.themes.filter((id) => id !== theme.id) : [...form.themes, theme.id],
                          )
                        }
                        className={cn("btn btn-sm", active ? "btn-gold" : "btn-ghost")}
                      >
                        <span aria-hidden>{theme.emoji}</span> {theme.label}
                        <span className="ml-1 text-[0.65rem] opacity-70">{verseCounts[theme.id] ?? 0}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="panel-soft space-y-3 p-4 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-2 text-cream/90 font-medium">
                    <Icon name="book" className="h-4 w-4 text-gold-300" />
                    <span>{availableVerses} verset(s) disponible(s) pour les thèmes sélectionnés</span>
                  </p>
                  <span className="badge badge-gold text-xs">Multi-traductions</span>
                </div>

                <Field
                  label="Traduction biblique pour cette campagne"
                  hint="Choisissez une version de référence ou laissez « Toutes les traductions » pour un panachage équilibré."
                >
                  <select
                    className="select text-xs"
                    value={
                      BIBLE_TRANSLATIONS.some((t) => form.verseTranslation.includes(t.name))
                        ? BIBLE_TRANSLATIONS.find((t) => form.verseTranslation.includes(t.name))?.name ?? ""
                        : form.verseTranslation.toLowerCase().includes("toutes")
                          ? "Toutes les traductions"
                          : "autre"
                    }
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === "Toutes les traductions") {
                        set("verseTranslation", "Toutes les traductions (LSG, BJ, BDS)");
                      } else if (v === "autre") {
                        set("verseTranslation", "");
                      } else {
                        set("verseTranslation", v);
                      }
                    }}
                  >
                    <option value="Toutes les traductions">
                      Toutes les traductions (mélange équilibré : Bible de Jérusalem, Semeur, Segond)
                    </option>
                    {BIBLE_TRANSLATIONS.map((tr) => (
                      <option key={tr.id} value={tr.name}>
                        {tr.name} ({tr.code}) — {tr.publisher}
                      </option>
                    ))}
                    <option value="autre">Mention personnalisée...</option>
                  </select>
                </Field>

                <Field
                  label="Mention de traduction affichée sur la carte"
                  hint="Cette mention apparaîtra sous la référence du verset sur la carte du destinataire."
                >
                  <input
                    className="input text-xs"
                    value={form.verseTranslation}
                    onChange={(event) => set("verseTranslation", event.target.value)}
                    placeholder="ex: Bible de Jérusalem, Bible du Semeur, Louis Segond..."
                  />
                </Field>

                {errors.verses ? <p className="text-xs text-rose-300">{errors.verses}</p> : null}
              </div>
            </div>
          ) : null}

          {/* ---------- Étape 5 ---------- */}
          {step === 5 ? (
            <div className="space-y-5">
              <h2 className="serif text-2xl text-cream">Aperçu et publication</h2>
              <ul className="space-y-2 text-sm text-cream/70">
                <li className="flex items-center gap-2">
                  <Icon name={errors.name ? "alert" : "check"} className={cn("h-4 w-4", errors.name ? "text-rose-300" : "text-emerald-300")} />
                  Campagne : {form.name || "—"} ({form.year})
                </li>
                <li className="flex items-center gap-2">
                  <Icon name="clock" className="h-4 w-4 text-gold-300" />
                  Période : {formatDate(form.startDate || null)} → {formatDate(form.endDate || null)}
                </li>
                <li className="flex items-center gap-2">
                  <Icon name={form.mediaMode === "photo" ? "image" : form.mediaMode === "video" ? "video" : "sparkles"} className="h-4 w-4 text-gold-300" />
                  Présentation : {form.mediaMode === "both" ? "photo + vidéo" : form.mediaMode === "video" ? "vidéo seule" : "photo seule"}
                </li>
                <li className="flex items-center gap-2">
                  <Icon name="music" className="h-4 w-4 text-gold-300" />
                  Musique : {selectedAudio ? selectedAudio.title : "aucune (la carte reste agréable sans son)"}
                </li>
                <li className="flex items-center gap-2">
                  <Icon name="book" className="h-4 w-4 text-gold-300" />
                  Versets : {form.autoVerse ? `${availableVerses} versets disponibles, sélection automatique` : "sélection manuelle désactivée"}
                </li>
                <li className="flex items-center gap-2">
                  <Icon name={words > MAX_MESSAGE_WORDS ? "alert" : "check"} className={cn("h-4 w-4", words > MAX_MESSAGE_WORDS ? "text-rose-300" : "text-emerald-300")} />
                  Message : {words} mot(s)
                </li>
              </ul>

              {Object.keys(errors).length ? (
                <div className="rounded-xl border border-rose-400/30 bg-rose-950/30 p-4">
                  <p className="mb-2 flex items-center gap-2 text-sm text-rose-200">
                    <Icon name="alert" className="h-4 w-4" /> À corriger avant publication
                  </p>
                  <ul className="list-inside list-disc space-y-1 text-xs text-rose-100/80">
                    {Object.values(errors).map((message) => (
                      <li key={message}>{message}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <p className="text-xs leading-relaxed text-cream/50">
                Après la création, vous ajouterez vos destinataires (manuellement ou par import CSV / Excel), puis
                l'application générera automatiquement un lien individuel par personne et préparera les messages
                WhatsApp.
              </p>
            </div>
          ) : null}

          {/* Navigation */}
          <div className="mt-7 flex flex-wrap items-center gap-2 border-t border-white/8 pt-5">
            <button type="button" className="btn btn-ghost" disabled={step === 1} onClick={() => setStep((value) => value - 1)}>
              <Icon name="arrowLeft" className="h-4 w-4" /> Précédent
            </button>
            {step < 5 ? (
              <button
                type="button"
                className="btn btn-outline-gold"
                disabled={!canNext}
                onClick={() => {
                  if (!canNext) {
                    notify(Object.values(errors)[0] ?? "Complétez cette étape", "error");
                    return;
                  }
                  setStep((value) => value + 1);
                }}
              >
                Suivant <Icon name="chevronRight" className="h-4 w-4" />
              </button>
            ) : null}
            <button type="button" className="btn btn-gold ml-auto" disabled={saving} onClick={() => void submit()}>
              {saving ? <Spinner className="h-4 w-4" /> : <Icon name="check" className="h-4 w-4" />}
              {campaign ? "Enregistrer les modifications" : "Créer la campagne"}
            </button>
          </div>
        </div>

        {/* Aperçu en direct */}
        <aside className="xl:sticky xl:top-24 xl:self-start">
          <p className="label mb-2">Aperçu de la carte générée</p>
          <PreviewCard form={form} photoUrl={selectedPhoto?.url ?? null} logoUrl={selectedLogo?.url ?? null} />
          <p className="mt-3 text-xs leading-relaxed text-cream/45">
            Aperçu fidèle à la fiche du destinataire : animation d'étoiles, prénom, titre « Mon Vœu pour Toi », média,
            message, parole biblique et signature. L'aperçu réel (avec le lien individuel) est disponible dans l'onglet
            « Aperçu » de la campagne.
          </p>
        </aside>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function MediaPicker({
  title,
  icon,
  assets,
  selectedId,
  onSelect,
  onUpload,
  onAddByUrl,
  onDeleteMedia,
  busy,
  error,
  accept,
  urlPlaceholder,
  optional,
}: {
  title: string;
  icon: "image" | "video" | "music" | "star";
  assets: ClientAsset[];
  selectedId: string;
  onSelect: (id: string) => void;
  onUpload: (file: File) => void;
  onAddByUrl?: (url: string, title: string) => Promise<void>;
  onDeleteMedia?: (id: string, title: string) => Promise<void>;
  busy: boolean;
  error?: string;
  accept: string;
  urlPlaceholder?: string;
  optional?: boolean;
}) {
  const [showUrl, setShowUrl] = useState(false);
  const [inputUrl, setInputUrl] = useState("");
  const [inputTitle, setInputTitle] = useState("");

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputUrl.trim() || !onAddByUrl) return;
    await onAddByUrl(inputUrl.trim(), inputTitle.trim());
    setInputUrl("");
    setInputTitle("");
    setShowUrl(false);
  };

  return (
    <div className="panel-soft p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm text-cream">
          <Icon name={icon} className="h-4 w-4 text-gold-300" />
          {title} {optional ? <span className="text-xs text-cream/40">(facultatif)</span> : null}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {onAddByUrl ? (
            <button
              type="button"
              className={cn("btn btn-sm", showUrl ? "btn-gold" : "btn-ghost")}
              onClick={() => setShowUrl((v) => !v)}
              title="Ajouter un lien URL direct sans limite de taille (erreur 413)"
            >
              <Icon name="link" className="h-3.5 w-3.5" />
              {showUrl ? "Fermer URL" : "+ Lien URL"}
            </button>
          ) : null}

          <label className="btn btn-ghost btn-sm cursor-pointer">
            {busy ? <Spinner className="h-3.5 w-3.5" /> : <Icon name="upload" className="h-3.5 w-3.5" />}
            Importer un fichier
            <input
              type="file"
              accept={accept}
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) onUpload(file);
                event.target.value = "";
              }}
            />
          </label>
        </div>
      </div>

      {showUrl ? (
        <form
          onSubmit={handleUrlSubmit}
          className="anim-rise mb-3 rounded-xl border border-gold-400/30 bg-black/40 p-3 space-y-2"
        >
          <p className="text-xs font-semibold text-gold-200">
            Ajouter par lien URL (sans limite de taille, contourne l&apos;erreur 413) :
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              className="input text-xs font-mono"
              placeholder={urlPlaceholder || "https://.../fichier.mp3 ou /audio/fichier.mp3"}
              value={inputUrl}
              onChange={(e) => setInputUrl(e.target.value)}
              required
            />
            <input
              className="input text-xs"
              placeholder="Titre pour ce média (ex: L'amour ne passera au2)"
              value={inputTitle}
              onChange={(e) => setInputTitle(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              className="btn btn-ghost btn-sm text-xs"
              onClick={() => setShowUrl(false)}
            >
              Annuler
            </button>
            <button type="submit" className="btn btn-gold btn-sm text-xs" disabled={busy || !inputUrl.trim()}>
              {busy ? <Spinner className="h-3.5 w-3.5" /> : <Icon name="check" className="h-3.5 w-3.5" />}
              Enregistrer et sélectionner
            </button>
          </div>
        </form>
      ) : null}
      {error ? <p className="mb-2 text-xs text-rose-300">{error}</p> : null}
      {assets.length === 0 ? (
        <p className="text-xs text-cream/45">Aucun fichier dans la bibliothèque pour ce type.</p>
      ) : (
        <div className="scroll-slim flex gap-3 overflow-x-auto pb-2">
          {assets.slice(0, 36).map((asset) => (
            <div
              key={asset.id}
              onClick={() => onSelect(selectedId === asset.id ? "" : asset.id)}
              className={cn(
                "group relative h-24 w-32 shrink-0 cursor-pointer overflow-hidden rounded-xl border transition",
                selectedId === asset.id
                  ? "border-gold-400 ring-2 ring-gold-400/40"
                  : "border-white/10 hover:border-gold-400/50",
              )}
              title={asset.title}
            >
              {asset.kind === "image" || asset.kind === "logo" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={asset.url} alt={asset.title} className="h-full w-full object-cover" />
              ) : asset.kind === "video" ? (
                <video src={asset.url} className="h-full w-full object-cover" muted preload="metadata" />
              ) : (
                <span className="flex h-full w-full items-center justify-center bg-night-800 text-gold-300">
                  <Icon name="music" className="h-6 w-6" />
                </span>
              )}
              <span className="absolute inset-x-0 bottom-0 truncate bg-night-950/80 px-2 py-1 text-[0.62rem] text-cream/80">
                {asset.title}
              </span>

              {/* Bouton de suppression directe pendant la création/modification de campagne */}
              {onDeleteMedia ? (
                <button
                  type="button"
                  className="absolute left-1 top-1 z-10 grid h-6 w-6 place-items-center rounded-full bg-rose-950/90 text-rose-200 border border-rose-400/40 opacity-70 hover:opacity-100 hover:scale-110 transition shadow"
                  onClick={(e) => {
                    e.stopPropagation();
                    void onDeleteMedia(asset.id, asset.title);
                  }}
                  title="Supprimer définitivement ce média"
                >
                  <Icon name="trash" className="h-3 w-3" />
                </button>
              ) : null}

              {selectedId === asset.id ? (
                <span className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-gold-400 text-night-950">
                  <Icon name="check" className="h-3 w-3" strokeWidth={3} />
                </span>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PreviewCard({
  form,
  photoUrl,
  logoUrl,
}: {
  form: FormState;
  photoUrl: string | null;
  logoUrl: string | null;
}) {
  return (
    <div className="panel relative overflow-hidden p-0">
      <div className="bg-cosmos relative min-h-[520px] overflow-hidden p-6">
        <StarField stars={40} particles={8} seed={13} intensity={0.9} />
        <div className="relative flex flex-col items-center text-center">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="" className="h-14 w-14 rounded-full object-cover gold-ring" />
          ) : null}
          <p className="mt-4 text-[0.6rem] uppercase tracking-[0.3em] text-gold-300/80">
            {form.name || "Nom de la campagne"} · {form.year}
          </p>
          <h3 className="serif mt-2 text-3xl font-semibold text-cream">
            Mon Vœu <span className="gold-text">pour Toi</span>
          </h3>
          <p className="serif mt-1 text-xl italic text-gold-200">Prénom</p>

          {photoUrl && form.mediaMode !== "video" ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photoUrl} alt="" className="mt-5 h-40 w-full rounded-2xl border border-gold-400/25 object-cover" />
          ) : null}
          {form.mediaMode !== "photo" ? (
            <div className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-gold-400/20 bg-night-950/60 px-4 py-5 text-xs text-cream/60">
              <Icon name="video" className="h-4 w-4 text-gold-300" /> Vidéo du destinataire
            </div>
          ) : null}

          <p className="mt-5 line-clamp-6 text-left text-sm leading-relaxed text-cream/80">
            {form.defaultMessage || "Votre message de vœux apparaîtra ici (300 mots maximum)."}
          </p>

          <div className="mt-5 w-full rounded-2xl border border-gold-400/25 bg-night-900/70 p-4">
            <p className="text-[0.6rem] uppercase tracking-[0.25em] text-gold-300/75">Parole biblique</p>
            <p className="serif mt-2 text-base italic leading-relaxed text-cream/90">
              « Verset sélectionné automatiquement selon les thèmes de la campagne »
            </p>
            <p className="serif mt-2 text-sm font-semibold text-gold-300">Référence biblique</p>
          </div>

          <div className="mt-5 w-full">
            <div className="mx-auto h-px w-24 bg-gradient-to-r from-transparent via-gold-400/60 to-transparent" />
            <p className="serif mt-3 text-xl text-gold-200">{form.senderName || "Nom de l'expéditeur"}</p>
            <p className="text-xs italic text-cream/60">{form.signature || "Signature personnalisée"}</p>
          </div>

          {form.audioAssetId ? (
            <div className="mt-5 flex w-full items-center gap-2 rounded-xl border border-gold-400/25 bg-night-950/80 px-3 py-2 text-xs text-cream/70">
              <Icon name="play" className="h-4 w-4 text-gold-300" /> Écouter mon message
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
