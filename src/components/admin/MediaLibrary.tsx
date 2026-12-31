"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EmptyState, Field, Icon, Modal, SectionTitle, Spinner, useToast } from "@/components/ui";
import { api, copyText } from "@/lib/client-api";
import type { ClientAsset } from "@/lib/client-types";
import { cn } from "@/lib/utils";

const KINDS = [
  { id: "all", label: "Tous", icon: "media" as const },
  { id: "image", label: "Photos", icon: "image" as const },
  { id: "video", label: "Vidéos", icon: "video" as const },
  { id: "audio", label: "Audios", icon: "music" as const },
  { id: "logo", label: "Logos", icon: "star" as const },
];

const KIND_DETAILS: Record<
  "image" | "video" | "audio" | "logo",
  {
    label: string;
    extensions: string;
    maxSize: string;
    accept: string;
    icon: "image" | "video" | "music" | "star";
    placeholderUrl: string;
    urlTip: string;
  }
> = {
  image: {
    label: "Photo",
    extensions: "JPG, PNG, WebP, GIF, AVIF",
    maxSize: "15 Mo",
    accept: "image/jpeg,image/png,image/webp,image/gif,image/avif,image/*",
    icon: "image",
    placeholderUrl: "https://.../photo.jpg ou /images/photo.jpg",
    urlTip: "Lien direct vers une image JPG, PNG ou WebP.",
  },
  video: {
    label: "Vidéo",
    extensions: "MP4, WebM, MOV, M4V, MKV",
    maxSize: "250 Mo",
    accept: "video/mp4,video/webm,video/quicktime,video/x-matroska,video/*",
    icon: "video",
    placeholderUrl: "https://.../video.mp4 ou /videos/video.mp4",
    urlTip: "Lien direct vers une vidéo MP4 ou WebM (S3, Cloudinary, Dropbox avec raw=1).",
  },
  audio: {
    label: "Audio / Musique",
    extensions: "MP3, WAV, M4A, OGG, AAC, FLAC",
    maxSize: "50 Mo",
    accept: "audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a,audio/ogg,audio/aac,audio/*",
    icon: "music",
    placeholderUrl: "https://.../L_amour_ne_passera.mp3 ou /audio/L_amour_ne_passera.mp3",
    urlTip:
      "Lien direct vers votre chanson MP3/WAV. Idéal pour contourner l'erreur 413 de Vercel/Nginx !",
  },
  logo: {
    label: "Logo du ministère",
    extensions: "PNG, JPG, WebP, SVG",
    maxSize: "8 Mo",
    accept: "image/png,image/jpeg,image/webp,image/svg+xml,image/*",
    icon: "star",
    placeholderUrl: "https://.../logo.png ou /branding/vino-esvi-logo.png",
    urlTip: "Lien vers l'image PNG transparente ou SVG du logo.",
  },
};

function humanSize(bytes: number): string {
  if (bytes <= 0) return "Lien externe";
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  return `${(bytes / 1024 / 1024).toFixed(1)} Mo`;
}

export function MediaLibrary({
  initialAssets = [],
  campaigns = [],
}: {
  initialAssets?: ClientAsset[];
  campaigns?: Array<{ id: string; name: string; year: number }>;
}) {
  const [assets, setAssets] = useState<ClientAsset[]>(initialAssets);
  const [campaignsList, setCampaignsList] = useState(campaigns);
  const [kind, setKind] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Choix du mode d'import : Fichier local OU Saisie manuelle par URL
  const [importMode, setImportMode] = useState<"file" | "url">("file");
  const [uploadKind, setUploadKind] = useState<"image" | "video" | "audio" | "logo">("audio");

  // Mode Fichier local
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileTitle, setFileTitle] = useState("");
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Mode URL manuelle
  const [manualUrl, setManualUrl] = useState("");
  const [manualTitle, setManualTitle] = useState("");
  const [savingManual, setSavingManual] = useState(false);

  // Modals & Actions avancées
  const [report, setReport] = useState<{
    title: string;
    lines: string[];
    ok: boolean;
    is413?: boolean;
    suggestedTitle?: string;
  } | null>(null);
  const [preview, setPreview] = useState<ClientAsset | null>(null);
  const [replacingAsset, setReplacingAsset] = useState<ClientAsset | null>(null);
  const [replaceFile, setReplaceFile] = useState<File | null>(null);
  const [replaceUrl, setReplaceUrl] = useState("");
  const [replaceBusy, setReplaceBusy] = useState(false);

  const [attachingAsset, setAttachingAsset] = useState<ClientAsset | null>(null);
  const [attachCampaignId, setAttachCampaignId] = useState("");
  const [attachRole, setAttachRole] = useState<"photo" | "video" | "audio" | "logo">("photo");
  const [attachBusy, setAttachBusy] = useState(false);

  const [deletingAsset, setDeletingAsset] = useState<ClientAsset | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceFileInputRef = useRef<HTMLInputElement | null>(null);
  const { notify, element } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.get<{ assets: ClientAsset[] }>(
        `/api/media${kind === "all" ? "" : `?kind=${kind}`}`,
      );
      setAssets(data.assets);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erreur de chargement";
      setLoadError(msg);
      notify(msg, "error");
    } finally {
      setLoading(false);
    }
  }, [kind, notify]);

  useEffect(() => {
    if (initialAssets.length === 0) {
      void load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ------------------------------------------------------------------ */
  /*  Soumission Fichier Local                                          */
  /* ------------------------------------------------------------------ */
  const handleFileSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedFile) {
      notify("Veuillez d'abord choisir un fichier sur votre appareil", "error");
      return;
    }

    setUploading(true);
    const form = new FormData();
    form.set("file", selectedFile);
    form.set("kind", uploadKind);
    const title = fileTitle.trim() || selectedFile.name.replace(/\.[^.]+$/, "");
    form.set("title", title);

    try {
      const result = await api.post<{ asset: ClientAsset; report: string[] }>("/api/media", form);
      setAssets((prev) => [result.asset, ...prev.filter((a) => a.id !== result.asset.id)]);
      setReport({ title: result.asset.title, lines: result.report, ok: true });
      notify(`« ${result.asset.title} » importé et validé avec succès`);
      setSelectedFile(null);
      setFileTitle("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      const message = err instanceof Error ? err.message : "Fichier rejeté par le contrôle";
      const is413 =
        message.includes("413") ||
        message.toLowerCase().includes("too large") ||
        message.toLowerCase().includes("volumineux");

      setReport({
        title: selectedFile.name,
        lines: [message],
        ok: false,
        is413,
        suggestedTitle: title,
      });
      notify(is413 ? "Erreur 413 : fichier trop lourd pour l'envoi direct" : message, "error");
    } finally {
      setUploading(false);
    }
  };

  /* ------------------------------------------------------------------ */
  /*  Soumission URL / Lien Manuel (sans limite de taille !)            */
  /* ------------------------------------------------------------------ */
  const handleManualUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = manualUrl.trim();
    if (!url) {
      notify("Veuillez renseigner un lien URL ou un chemin de fichier", "error");
      return;
    }
    if (!/^https?:\/\//i.test(url) && !url.startsWith("/")) {
      notify("L'adresse doit commencer par http://, https:// ou / (chemin local)", "error");
      return;
    }

    setSavingManual(true);
    const fallbackTitle =
      manualTitle.trim() ||
      url.split("/").pop()?.split("?")[0]?.replace(/\.[^.]+$/, "") ||
      "Média manuel";

    try {
      const result = await api.post<{ asset: ClientAsset; report: string[] }>("/api/media", {
        kind: uploadKind,
        title: fallbackTitle,
        url,
      });
      setAssets((prev) => [result.asset, ...prev.filter((a) => a.id !== result.asset.id)]);
      setReport({ title: result.asset.title, lines: result.report, ok: true });
      notify(`Média « ${result.asset.title} » enregistré avec succès dans la bibliothèque`);
      setManualUrl("");
      setManualTitle("");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Impossible d'ajouter ce lien";
      notify(message, "error");
    } finally {
      setSavingManual(false);
    }
  };

  /* ------------------------------------------------------------------ */
  /*  Actions sur les cartes médias : Remplacement, Association, Suppr  */
  /* ------------------------------------------------------------------ */
  const confirmDelete = async () => {
    if (!deletingAsset) return;
    setDeleteBusy(true);
    try {
      await api.del(`/api/media/${deletingAsset.id}`);
      setAssets((prev) => prev.filter((row) => row.id !== deletingAsset.id));
      notify(`« ${deletingAsset.title} » supprimé définitivement`);
      setDeletingAsset(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur de suppression", "error");
    } finally {
      setDeleteBusy(false);
    }
  };

  const submitReplace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replacingAsset) return;
    setReplaceBusy(true);

    try {
      if (replaceFile) {
        const form = new FormData();
        form.set("file", replaceFile);
        form.set("title", replacingAsset.title);
        const res = await api.post<{ asset: ClientAsset }>(
          `/api/media/${replacingAsset.id}/replace`,
          form,
        );
        if (res.asset) {
          setAssets((prev) => prev.map((a) => (a.id === replacingAsset.id ? res.asset : a)));
          notify(`Fichier de « ${replacingAsset.title} » remplacé avec succès`);
        }
      } else if (replaceUrl.trim()) {
        const res = await api.post<{ asset: ClientAsset }>(
          `/api/media/${replacingAsset.id}/replace`,
          { url: replaceUrl.trim(), title: replacingAsset.title },
        );
        if (res.asset) {
          setAssets((prev) => prev.map((a) => (a.id === replacingAsset.id ? res.asset : a)));
          notify(`Lien de « ${replacingAsset.title} » remplacé avec succès`);
        }
      } else {
        notify("Veuillez sélectionner un nouveau fichier ou saisir une URL", "error");
        setReplaceBusy(false);
        return;
      }
      setReplacingAsset(null);
      setReplaceFile(null);
      setReplaceUrl("");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur lors du remplacement", "error");
    } finally {
      setReplaceBusy(false);
    }
  };

  const submitAttach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!attachingAsset || !attachCampaignId) {
      notify("Veuillez sélectionner une campagne cible", "error");
      return;
    }
    setAttachBusy(true);
    try {
      await api.post(`/api/media/${attachingAsset.id}/attach`, {
        campaignId: attachCampaignId,
        role: attachRole,
      });
      const camp = campaignsList.find((c) => c.id === attachCampaignId);
      notify(
        `« ${attachingAsset.title} » associé avec succès à la campagne « ${camp?.name ?? "sélectionnée"} »`,
      );
      setAttachingAsset(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur lors de l'association", "error");
    } finally {
      setAttachBusy(false);
    }
  };

  const rename = async (asset: ClientAsset, title: string) => {
    try {
      await api.patch(`/api/media/${asset.id}`, { title });
      setAssets((prev) => prev.map((row) => (row.id === asset.id ? { ...row, title } : row)));
      notify("Titre mis à jour");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur", "error");
    }
  };

  const handleCopyUrl = async (url: string) => {
    const fullUrl = url.startsWith("http")
      ? url
      : `${typeof window !== "undefined" ? window.location.origin : ""}${url}`;
    const ok = await copyText(fullUrl);
    notify(ok ? "Lien du fichier copié dans le presse-papier" : "Impossible de copier", ok ? "ok" : "error");
  };

  // Compteurs par type
  const counts = useMemo(() => {
    const map = { all: assets.length, image: 0, video: 0, audio: 0, logo: 0 };
    assets.forEach((a) => {
      if (a.kind in map) map[a.kind as keyof typeof map] += 1;
    });
    return map;
  }, [assets]);

  // Filtrage
  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((asset) => {
      const matchKind = kind === "all" || asset.kind === kind;
      if (!matchKind) return false;
      if (!q) return true;
      return (
        asset.title.toLowerCase().includes(q) ||
        asset.originalName.toLowerCase().includes(q) ||
        asset.storageKey.toLowerCase().includes(q) ||
        asset.mimeType.toLowerCase().includes(q)
      );
    });
  }, [assets, kind, search]);

  const totalBytes = useMemo(
    () => assets.reduce((total, asset) => total + (asset.bytes || 0), 0),
    [assets],
  );

  const currentDetail = KIND_DETAILS[uploadKind];

  return (
    <div>
      {element}

      {/* Titre et en-tête */}
      <SectionTitle
        title="Bibliothèque multimédia"
        subtitle="Photos, vidéos, musiques d'ambiance et logos. Importez par téléversement de fichier ou par lien URL direct sans limite de taille."
        icon="media"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge badge-gold">
              {assets.length} fichier(s) · {humanSize(totalBytes)}
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => void load()}
              disabled={loading}
              title="Actualiser la liste des médias"
            >
              <Icon name="refresh" className={cn("h-4 w-4", loading && "anim-spin")} />
              <span>Actualiser</span>
            </button>
          </div>
        }
      />

      {/* ============================================================ */}
      {/*  ZONE D'IMPORTATION : DEUX MODES CLAIRS (Fichier OU URL)     */}
      {/* ============================================================ */}
      <div className="panel mb-8 overflow-hidden border-2 border-gold-400/30 bg-gradient-to-b from-night-850 to-night-950 p-6 shadow-2xl">
        {/* En-tête de la zone d'import */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-gold-400/15 pb-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-gold-400/20 text-gold-300">
              <Icon name="upload" className="h-5 w-5" />
            </span>
            <div>
              <h2 className="serif text-xl font-semibold text-cream">Ajouter un média à la bibliothèque</h2>
              <p className="text-xs text-cream/60">
                Choisissez votre méthode : téléversement direct de fichier ou lien URL manuel (recommandé pour les MP3/vidéos).
              </p>
            </div>
          </div>

          {/* Bascule Mode Fichier / Mode URL */}
          <div className="flex rounded-xl bg-black/50 p-1 border border-white/10">
            <button
              type="button"
              onClick={() => setImportMode("file")}
              className={cn(
                "btn btn-sm text-xs font-semibold transition-all",
                importMode === "file"
                  ? "btn-gold shadow-md"
                  : "text-cream/70 hover:bg-white/10 hover:text-cream",
              )}
            >
              <Icon name="upload" className="h-3.5 w-3.5" />
              <span>Téléverser un fichier</span>
            </button>
            <button
              type="button"
              onClick={() => setImportMode("url")}
              className={cn(
                "btn btn-sm text-xs font-semibold transition-all",
                importMode === "url"
                  ? "btn-gold shadow-md"
                  : "text-cream/70 hover:bg-white/10 hover:text-cream",
              )}
              title="Sans limite de taille : idéal pour les chansons MP3 et vidéos (contourne l'erreur 413)"
            >
              <Icon name="link" className="h-3.5 w-3.5" />
              <span>Ajouter par Lien / URL (sans limite 413)</span>
            </button>
          </div>
        </div>

        {/* Choix du type de média (Photo, Vidéo, Audio, Logo) */}
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-wider text-gold-300/80 mr-2">
            Type de média :
          </span>
          {(["image", "video", "audio", "logo"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setUploadKind(k);
                setSelectedFile(null);
              }}
              className={cn(
                "btn btn-sm text-xs font-semibold transition-all",
                uploadKind === k
                  ? "btn-outline-gold border-gold-400 bg-gold-400/20 text-gold-200"
                  : "btn-ghost text-cream/70",
              )}
            >
              <Icon name={KIND_DETAILS[k].icon} className="h-3.5 w-3.5" />
              <span>{KIND_DETAILS[k].label}</span>
            </button>
          ))}
        </div>

        {/* ------------------------------------------------------------ */}
        {/*  MODE 1 : TÉLÉVERSEMENT DE FICHIER LOCAL                     */}
        {/* ------------------------------------------------------------ */}
        {importMode === "file" ? (
          <form onSubmit={handleFileSubmit} className="space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const files = e.dataTransfer.files;
                if (files && files.length > 0) {
                  setSelectedFile(files[0]);
                  setFileTitle(files[0].name.replace(/\.[^.]+$/, ""));
                }
              }}
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                "group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-all",
                isDragging
                  ? "border-gold-300 bg-gold-400/20 scale-[1.01]"
                  : selectedFile
                    ? "border-emerald-400/50 bg-emerald-950/25"
                    : "border-gold-400/35 bg-white/[0.02] hover:border-gold-400 hover:bg-gold-400/[0.05]",
              )}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept={currentDetail.accept}
                className="hidden"
                onChange={(e) => {
                  const files = e.target.files;
                  if (files && files.length > 0) {
                    setSelectedFile(files[0]);
                    setFileTitle(files[0].name.replace(/\.[^.]+$/, ""));
                  }
                }}
              />

              <span className="grid h-14 w-14 place-items-center rounded-full border border-gold-400/40 bg-gold-400/15 text-gold-300 group-hover:scale-110 transition-transform">
                <Icon name={currentDetail.icon} className="h-7 w-7" />
              </span>

              {selectedFile ? (
                <div className="mt-3">
                  <span className="badge badge-green mb-1.5 text-xs">Fichier sélectionné</span>
                  <p className="serif text-xl font-semibold text-cream">{selectedFile.name}</p>
                  <p className="mt-1 text-xs text-cream/60">
                    Taille : <strong className="text-gold-200">{humanSize(selectedFile.size)}</strong>
                    {selectedFile.size > 4.5 * 1024 * 1024 ? (
                      <span className="ml-2 text-rose-300 font-medium">
                        (Attention : si vous êtes sur Vercel, les fichiers &gt; 4,5 Mo échouent en Erreur 413. Utilisez le mode « Ajouter par Lien / URL » ci-dessus)
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-2 text-[0.7rem] text-gold-300/80 underline">
                    Cliquez ici pour changer de fichier
                  </p>
                </div>
              ) : (
                <div className="mt-3 space-y-1">
                  <p className="serif text-lg font-semibold text-cream">
                    Cliquez ici pour choisir un fichier <span className="gold-text">{currentDetail.label}</span>
                  </p>
                  <p className="text-xs text-cream/60">ou glissez-déposez le fichier ici depuis votre ordinateur</p>
                  <div className="pt-2 flex flex-wrap justify-center gap-2 text-[0.7rem] text-cream/45">
                    <span className="badge badge-muted">Formats : {currentDetail.extensions}</span>
                    <span className="badge badge-gold">Max direct : {currentDetail.maxSize}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Saisie titre + validation */}
            {selectedFile ? (
              <div className="anim-rise panel-soft flex flex-wrap items-end gap-3 p-4">
                <div className="min-w-[260px] flex-1">
                  <Field label="Titre de ce média">
                    <input
                      className="input"
                      value={fileTitle}
                      onChange={(e) => setFileTitle(e.target.value)}
                      placeholder={selectedFile.name.replace(/\.[^.]+$/, "")}
                    />
                  </Field>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedFile(null);
                      setFileTitle("");
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    disabled={uploading}
                  >
                    Annuler
                  </button>
                  <button type="submit" className="btn btn-gold" disabled={uploading}>
                    {uploading ? <Spinner className="h-4 w-4" /> : <Icon name="check" className="h-4 w-4" />}
                    {uploading ? "Contrôle & téléversement..." : "Valider et enregistrer"}
                  </button>
                </div>
              </div>
            ) : null}
          </form>
        ) : null}

        {/* ------------------------------------------------------------ */}
        {/*  MODE 2 : AJOUT PAR LIEN / URL MANUELLE (contourne 413)      */}
        {/* ------------------------------------------------------------ */}
        {importMode === "url" ? (
          <form onSubmit={handleManualUrlSubmit} className="space-y-4">
            <div className="rounded-2xl border border-gold-400/35 bg-gold-400/[0.04] p-5">
              <div className="mb-4 flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gold-400/20 text-gold-300">
                  <Icon name="link" className="h-5 w-5" />
                </span>
                <div>
                  <p className="serif text-lg font-semibold text-cream">
                    Ajouter un fichier <span className="gold-text">{currentDetail.label}</span> par son lien URL direct
                  </p>
                  <p className="text-xs leading-relaxed text-cream/70">
                    Ce mode ne passe pas par les serveurs de Vercel pour le fichier binaire : il n&apos;a donc{" "}
                    <strong className="text-gold-200">aucune limite de taille</strong> et ne rencontre jamais l&apos;Erreur 413 !
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Field
                    label={`Adresse web ou chemin du fichier (${currentDetail.label}) *`}
                    hint={currentDetail.urlTip}
                  >
                    <div className="relative">
                      <Icon
                        name="link"
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cream/40"
                      />
                      <input
                        className="input pl-9 font-mono text-xs"
                        value={manualUrl}
                        onChange={(e) => setManualUrl(e.target.value)}
                        placeholder={currentDetail.placeholderUrl}
                        required
                      />
                    </div>
                  </Field>
                </div>

                <div className="sm:col-span-2">
                  <Field
                    label="Titre pour ce média (ex: L'amour ne passera au2) *"
                    hint="Ce nom sera affiché dans vos campagnes de vœux pour sélectionner cette musique ou vidéo."
                  >
                    <input
                      className="input"
                      value={manualTitle}
                      onChange={(e) => setManualTitle(e.target.value)}
                      placeholder="L'amour ne passera au2"
                      required
                    />
                  </Field>
                </div>
              </div>

              {/* Guide pratique des solutions d'hébergement */}
              <div className="mt-4 rounded-xl border border-white/10 bg-black/30 p-3.5 text-xs leading-relaxed text-cream/70">
                <p className="font-semibold text-gold-200 mb-1.5 flex items-center gap-1.5">
                  <Icon name="info" className="h-3.5 w-3.5" />
                  Où héberger vos fichiers MP3 / vidéos gratuitement pour obtenir un lien direct ?
                </p>
                <ul className="list-disc pl-4 space-y-1 text-[0.72rem]">
                  <li>
                    <strong className="text-cream">Option A (Dropbox) :</strong> Téléversez votre fichier MP3 sur Dropbox, copiez son lien de partage et collez-le ici. L&apos;application remplace automatiquement <code>dl=0</code> par <code>raw=1</code> pour que le lecteur joue le chant directement !
                  </li>
                  <li>
                    <strong className="text-cream">Option B (Dossier public du projet) :</strong> Déposez votre chanson dans le dossier <code>public/audio/</code> de votre projet (par exemple <code>public/audio/L_amour_ne_passera.mp3</code>) et saisissez simplement ici : <code>/audio/L_amour_ne_passera.mp3</code>.
                  </li>
                  <li>
                    <strong className="text-cream">Option C (Hébergement objet) :</strong> Cloudinary, Supabase Storage, Amazon S3, Backblaze B2 ou Google Drive direct link.
                  </li>
                </ul>
              </div>

              <div className="mt-4 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  className="btn btn-ghost text-xs"
                  onClick={() => {
                    setManualUrl("");
                    setManualTitle("");
                  }}
                  disabled={savingManual}
                >
                  Effacer
                </button>
                <button type="submit" className="btn btn-gold text-xs" disabled={savingManual}>
                  {savingManual ? <Spinner className="h-4 w-4" /> : <Icon name="check" className="h-4 w-4" />}
                  {savingManual ? "Enregistrement en cours..." : "Enregistrer ce média dans la bibliothèque"}
                </button>
              </div>
            </div>
          </form>
        ) : null}
      </div>

      {/* ============================================================ */}
      {/*  FILTRES & RECHERCHE                                         */}
      {/* ============================================================ */}
      <div className="panel mb-6 flex flex-wrap items-center justify-between gap-4 p-4">
        {/* Onglets des catégories */}
        <div className="flex flex-wrap gap-2">
          {KINDS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setKind(item.id)}
              className={cn("btn btn-sm", kind === item.id ? "btn-gold" : "btn-ghost")}
            >
              <Icon name={item.icon} className="h-4 w-4" />
              <span>{item.label}</span>
              <span className="ml-1 text-[0.68rem] opacity-75">
                ({counts[item.id as keyof typeof counts] ?? 0})
              </span>
            </button>
          ))}
        </div>

        {/* Champ de recherche */}
        <div className="relative min-w-[240px] flex-1 sm:max-w-xs">
          <Icon
            name="search"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cream/40"
          />
          <input
            className="input pl-9 text-xs"
            placeholder="Rechercher par titre ou nom..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* ============================================================ */}
      {/*  AFFICHAGE DE LA BIBLIOTHÈQUE / ÉTATS DE CHARGEMENT          */}
      {/* ============================================================ */}
      {loading ? (
        <div className="panel flex flex-col items-center justify-center gap-3 py-16 text-center text-cream/60">
          <Spinner className="h-6 w-6 text-gold-300" />
          <p className="serif text-lg text-cream">Chargement de la bibliothèque...</p>
        </div>
      ) : loadError ? (
        <div className="panel flex flex-col items-center justify-center gap-3 border-rose-400/30 bg-rose-950/20 p-8 text-center">
          <Icon name="alert" className="h-8 w-8 text-rose-300" />
          <p className="serif text-xl text-cream">Impossible de charger la bibliothèque</p>
          <p className="max-w-md text-xs text-rose-200">{loadError}</p>
          <button type="button" className="btn btn-gold btn-sm mt-2" onClick={() => void load()}>
            <Icon name="refresh" className="h-4 w-4" /> Réessayer
          </button>
        </div>
      ) : filteredAssets.length === 0 ? (
        <EmptyState
          icon="media"
          title={search ? "Aucun résultat trouvé" : "Aucun média pour cette catégorie"}
          description={
            search
              ? `Aucun fichier ne correspond à la recherche « ${search} ».`
              : "Utilisez le formulaire ci-dessus pour téléverser un fichier ou enregistrer un lien URL direct."
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredAssets.map((asset) => {
            const isExternal =
              asset.storageKey.startsWith("http://") ||
              asset.storageKey.startsWith("https://") ||
              asset.bytes === 0;

            return (
              <article
                key={asset.id}
                className="panel group relative flex flex-col overflow-hidden border border-gold-400/15 transition-all hover:border-gold-400/40 hover:shadow-xl"
              >
                {/* Zone d'aperçu média */}
                <div className="relative h-44 w-full bg-night-950">
                  {asset.kind === "image" || asset.kind === "logo" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={asset.url}
                      alt={asset.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      loading="lazy"
                    />
                  ) : asset.kind === "video" ? (
                    <video src={asset.url} className="h-full w-full object-cover" muted controls preload="metadata" />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-3 bg-gradient-to-b from-night-800 to-night-950 p-4 text-gold-300">
                      <Icon name="music" className="h-10 w-10" />
                      <audio src={asset.url} controls className="h-8 w-full max-w-[200px]" preload="none" />
                    </div>
                  )}

                  <div className="absolute left-2 top-2 flex flex-wrap gap-1">
                    <span className="badge badge-gold text-[0.65rem] shadow">
                      {asset.kind === "image"
                        ? "Photo"
                        : asset.kind === "video"
                          ? "Vidéo"
                          : asset.kind === "audio"
                            ? "Audio"
                            : "Logo"}
                    </span>
                    {isExternal ? (
                      <span className="badge badge-blue text-[0.65rem] shadow">Lien URL</span>
                    ) : null}
                  </div>
                </div>

                {/* Détails du fichier */}
                <div className="flex flex-1 flex-col p-4">
                  <p className="serif truncate text-base font-semibold text-cream" title={asset.title}>
                    {asset.title}
                  </p>
                  <p className="mt-0.5 truncate text-[0.72rem] text-cream/50" title={asset.originalName}>
                    {asset.originalName} {asset.bytes > 0 ? `· ${humanSize(asset.bytes)}` : ""}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1">
                    <span className={cn("badge text-[0.65rem]", asset.status === "validated" ? "badge-green" : "badge-red")}>
                      <Icon name={asset.status === "validated" ? "check" : "alert"} className="h-3 w-3" />
                      {asset.status === "validated" ? "Validé" : "Rejeté"}
                    </span>
                    <span className="badge badge-muted text-[0.65rem]">.{asset.originalName.split(".").pop()}</span>
                  </div>

                  {/* Boutons d'action complets */}
                  <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-4">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm text-xs !px-2"
                      onClick={() => setPreview(asset)}
                      title="Prévisualiser ce média en grand format"
                    >
                      <Icon name="eye" className="h-3.5 w-3.5" />
                      <span>Aperçu</span>
                    </button>

                    <button
                      type="button"
                      className="btn btn-outline-gold btn-sm text-xs !px-2"
                      onClick={() => {
                        setReplacingAsset(asset);
                        setReplaceFile(null);
                        setReplaceUrl("");
                      }}
                      title="Remplacer ce fichier par un nouveau (conserve la liaison aux campagnes)"
                    >
                      <Icon name="refresh" className="h-3.5 w-3.5" />
                      <span>Remplacer</span>
                    </button>

                    {campaignsList.length > 0 ? (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm text-xs !px-2"
                        onClick={() => {
                          setAttachingAsset(asset);
                          setAttachCampaignId(campaignsList[0]?.id ?? "");
                          setAttachRole(
                            asset.kind === "video"
                              ? "video"
                              : asset.kind === "audio"
                                ? "audio"
                                : asset.kind === "logo"
                                  ? "logo"
                                  : "photo",
                          );
                        }}
                        title="Associer directement ce média à une campagne"
                      >
                        <Icon name="campaign" className="h-3.5 w-3.5" />
                        <span>Associer</span>
                      </button>
                    ) : null}

                    <button
                      type="button"
                      className="btn btn-ghost btn-sm text-xs !px-2"
                      onClick={() => void handleCopyUrl(asset.url)}
                      title="Copier le lien public du fichier"
                    >
                      <Icon name="link" className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      className="btn btn-ghost btn-sm text-xs !px-2"
                      onClick={() => {
                        const next = window.prompt("Nouveau titre pour ce média :", asset.title);
                        if (next && next.trim() && next !== asset.title) {
                          void rename(asset, next.trim());
                        }
                      }}
                      title="Renommer ce média"
                    >
                      <Icon name="edit" className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      className="btn btn-danger btn-sm text-xs ml-auto !px-2"
                      onClick={() => setDeletingAsset(asset)}
                      title="Supprimer définitivement ce média (confirmation obligatoire)"
                    >
                      <Icon name="trash" className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Prévisualisation & Détails Média */}
      <Modal open={Boolean(preview)} onClose={() => setPreview(null)} title={`Aperçu — ${preview?.title ?? ""}`}>
        {preview ? (
          <div className="space-y-4">
            {/* Rendu plein format selon le type de média */}
            <div className="overflow-hidden rounded-2xl border border-gold-400/25 bg-night-950 p-2 text-center">
              {preview.kind === "image" || preview.kind === "logo" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={preview.url}
                  alt={preview.title}
                  className="mx-auto max-h-[340px] w-auto rounded-xl object-contain shadow-2xl"
                />
              ) : preview.kind === "video" ? (
                <video src={preview.url} controls autoPlay className="mx-auto max-h-[340px] w-full rounded-xl" />
              ) : (
                <div className="flex flex-col items-center justify-center gap-3 py-8 text-gold-300">
                  <Icon name="music" className="h-12 w-12" />
                  <p className="serif text-lg font-semibold text-cream">{preview.title}</p>
                  <audio src={preview.url} controls className="w-full max-w-md" autoPlay />
                </div>
              )}
            </div>

            <div className="panel-soft p-4">
              <p className="label">Rapport de contrôle & persistance</p>
              <ul className="space-y-1.5 text-xs text-cream/80">
                {preview.controlReport.map((line, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <Icon name="check" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-300" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <dl className="grid grid-cols-2 gap-2 text-xs">
              {[
                ["Catégorie", preview.kind.toUpperCase()],
                ["Format MIME", preview.mimeType],
                ["Poids", humanSize(preview.bytes)],
                ["Empreinte SHA-256", preview.sha256.slice(0, 16) + "…"],
                ["Fichier d'origine", preview.originalName],
                ["Stockage", preview.storageKey.startsWith("http") ? "URL externe" : "PostgreSQL + Disque"],
              ].map(([lbl, val]) => (
                <div key={lbl} className="panel-soft px-3 py-2">
                  <dt className="text-cream/45">{lbl}</dt>
                  <dd className="truncate font-mono text-cream/90">{val}</dd>
                </div>
              ))}
            </dl>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                className="btn btn-outline-gold btn-sm text-xs"
                onClick={() => {
                  setReplacingAsset(preview);
                  setPreview(null);
                  setReplaceFile(null);
                  setReplaceUrl("");
                }}
              >
                <Icon name="refresh" className="h-3.5 w-3.5" /> Remplacer ce fichier
              </button>
              <button type="button" className="btn btn-ghost btn-sm text-xs" onClick={() => void handleCopyUrl(preview.url)}>
                <Icon name="link" className="h-3.5 w-3.5" /> Copier l&apos;URL
              </button>
              <a href={preview.url} target="_blank" rel="noreferrer" className="btn btn-gold btn-sm text-xs">
                <Icon name="external" className="h-3.5 w-3.5" /> Ouvrir dans un onglet
              </a>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Modal 1 : Remplacer un fichier existant */}
      <Modal
        open={Boolean(replacingAsset)}
        onClose={() => {
          setReplacingAsset(null);
          setReplaceFile(null);
          setReplaceUrl("");
        }}
        title={`Remplacer le fichier — ${replacingAsset?.title ?? ""}`}
      >
        {replacingAsset ? (
          <form onSubmit={submitReplace} className="space-y-4">
            <div className="rounded-xl border border-gold-400/25 bg-gold-400/5 p-3.5 text-xs text-cream/80">
              <p className="font-semibold text-gold-200 mb-1">
                ✓ Liaison aux campagnes préservée
              </p>
              <p>
                L&apos;identifiant de ce média est conservé. Toutes les campagnes qui l&apos;utilisent
                afficheront automatiquement la nouvelle version sans aucune modification de votre part.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <span className="label">Option A : Téléverser un nouveau fichier</span>
                <label className="btn btn-ghost w-full cursor-pointer justify-start text-xs">
                  <Icon name="upload" className="h-4 w-4 text-gold-300 mr-1" />
                  {replaceFile ? replaceFile.name : "Choisir un nouveau fichier sur votre appareil..."}
                  <input
                    ref={replaceFileInputRef}
                    type="file"
                    className="hidden"
                    accept={KIND_DETAILS[replacingAsset.kind].accept}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setReplaceFile(f);
                        setReplaceUrl("");
                      }
                    }}
                  />
                </label>
                {replaceFile ? (
                  <p className="mt-1 text-[0.7rem] text-emerald-300">
                    Fichier sélectionné : {replaceFile.name} ({humanSize(replaceFile.size)})
                  </p>
                ) : null}
              </div>

              <div className="relative my-2 text-center text-xs text-cream/40">
                <span className="bg-night-900 px-2">OU</span>
              </div>

              <div>
                <Field
                  label="Option B : Saisir une nouvelle URL web (contourne limite 413)"
                  hint="Lien direct (Dropbox, S3, Cloudinary, dossier public...)"
                >
                  <input
                    className="input text-xs font-mono"
                    placeholder="https://.../nouveau_fichier.mp3"
                    value={replaceUrl}
                    onChange={(e) => {
                      setReplaceUrl(e.target.value);
                      if (e.target.value.trim()) setReplaceFile(null);
                    }}
                  />
                </Field>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setReplacingAsset(null)}
                disabled={replaceBusy}
              >
                Annuler
              </button>
              <button
                type="submit"
                className="btn btn-gold btn-sm"
                disabled={replaceBusy || (!replaceFile && !replaceUrl.trim())}
              >
                {replaceBusy ? <Spinner className="h-4 w-4" /> : <Icon name="check" className="h-4 w-4" />}
                {replaceBusy ? "Remplacement..." : "Valider le remplacement"}
              </button>
            </div>
          </form>
        ) : null}
      </Modal>

      {/* Modal 2 : Associer facilement à une campagne */}
      <Modal
        open={Boolean(attachingAsset)}
        onClose={() => setAttachingAsset(null)}
        title={`Associer à une campagne — ${attachingAsset?.title ?? ""}`}
      >
        {attachingAsset ? (
          <form onSubmit={submitAttach} className="space-y-4">
            <p className="text-xs text-cream/70">
              Choisissez la campagne à laquelle vous souhaitez associer ce média, ainsi que son rôle.
            </p>

            <Field label="Sélectionnez la campagne cible *">
              <select
                className="select text-xs"
                value={attachCampaignId}
                onChange={(e) => setAttachCampaignId(e.target.value)}
                required
              >
                {campaignsList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.year})
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Rôle de ce média dans la campagne *">
              <select
                className="select text-xs"
                value={attachRole}
                onChange={(e) => setAttachRole(e.target.value as "photo" | "video" | "audio" | "logo")}
                required
              >
                <option value="photo">Photographie principale de la carte</option>
                <option value="audio">Musique de fond (ambiance musicale)</option>
                <option value="video">Vidéo de vœux</option>
                <option value="logo">Logo officiel affiché sur la carte</option>
              </select>
            </Field>

            <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setAttachingAsset(null)}
                disabled={attachBusy}
              >
                Annuler
              </button>
              <button type="submit" className="btn btn-gold btn-sm" disabled={attachBusy}>
                {attachBusy ? <Spinner className="h-4 w-4" /> : <Icon name="check" className="h-4 w-4" />}
                {attachBusy ? "Association..." : "Confirmer l'association"}
              </button>
            </div>
          </form>
        ) : null}
      </Modal>

      {/* Modal 3 : Confirmation obligatoire de suppression */}
      <Modal
        open={Boolean(deletingAsset)}
        onClose={() => setDeletingAsset(null)}
        title="Confirmation obligatoire de suppression"
      >
        {deletingAsset ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-rose-400/40 bg-rose-950/30 p-4 text-xs leading-relaxed text-rose-100">
              <p className="font-semibold text-rose-200 mb-1 flex items-center gap-2 text-sm">
                <Icon name="alert" className="h-4 w-4 text-rose-300" />
                Attention : suppression définitive
              </p>
              <p>
                Vous êtes sur le point de supprimer définitivement le média suivant :
              </p>
              <p className="serif text-base font-semibold text-cream mt-1">
                « {deletingAsset.title} » ({deletingAsset.originalName})
              </p>
              <p className="mt-2">
                Ce fichier sera retiré de la base de données PostgreSQL et du stockage. S&apos;il était utilisé dans des campagnes de vœux, il en sera automatiquement détaché.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setDeletingAsset(null)}
                disabled={deleteBusy}
              >
                Annuler
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => void confirmDelete()}
                disabled={deleteBusy}
              >
                {deleteBusy ? <Spinner className="h-4 w-4" /> : <Icon name="trash" className="h-4 w-4" />}
                {deleteBusy ? "Suppression en cours..." : "Confirmer la suppression définitive"}
              </button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Modal Résultat du contrôle après upload */}
      <Modal open={Boolean(report)} onClose={() => setReport(null)} title="Résultat de l'importation">
        {report ? (
          <div className="space-y-4">
            <p className="serif text-lg text-cream">{report.title}</p>

            {/* Encart spécifique et très explicite si Erreur 413 */}
            {report.is413 ? (
              <div className="rounded-xl border border-amber-400/40 bg-amber-950/30 p-4 text-xs leading-relaxed text-amber-100">
                <p className="font-semibold text-amber-200 mb-1 flex items-center gap-2 text-sm">
                  <Icon name="alert" className="h-4 w-4 text-amber-300" />
                  Pourquoi cette erreur 413 est apparue ?
                </p>
                <p className="mt-1">
                  Ce fichier audio ou vidéo dépasse la limite maximale autorisée pour un téléversement direct sur votre hébergeur (Vercel limite à 4,5 Mo par requête, et Nginx à 1 Mo par défaut).
                </p>
                <div className="mt-3 rounded-lg bg-black/40 p-3 border border-amber-400/30">
                  <p className="font-medium text-gold-200 mb-1">
                    Solution immédiate (contourne la limite à 100%) :
                  </p>
                  <p>
                    Cliquez sur le bouton ci-dessous pour passer en mode <strong className="text-cream">« Ajouter par Lien / URL »</strong>. Vous pourrez coller directement le lien web de votre chanson (Dropbox, Google Drive, Cloudinary ou dossier public) sans aucune limite de taille !
                  </p>
                </div>
                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    className="btn btn-gold btn-sm"
                    onClick={() => {
                      setImportMode("url");
                      setUploadKind("audio");
                      if (report.suggestedTitle) {
                        setManualTitle(report.suggestedTitle);
                      }
                      setReport(null);
                    }}
                  >
                    <Icon name="link" className="h-4 w-4" />
                    Passer au mode « Ajouter par Lien / URL »
                  </button>
                </div>
              </div>
            ) : null}

            <ul className="space-y-1 text-xs">
              {report.lines.map((line, idx) => (
                <li
                  key={idx}
                  className={cn(
                    "flex items-start gap-2 rounded-lg px-3 py-2",
                    report.ok
                      ? "bg-emerald-500/10 text-emerald-100/90"
                      : "bg-rose-500/10 text-rose-100/90",
                  )}
                >
                  <Icon name={report.ok ? "check" : "alert"} className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            <div className="flex justify-end pt-2">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReport(null)}>
                Fermer
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
