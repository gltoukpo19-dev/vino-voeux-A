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
  { label: string; extensions: string; maxSize: string; accept: string; icon: "image" | "video" | "music" | "star" }
> = {
  image: {
    label: "Photo",
    extensions: "JPG, PNG, WebP, GIF, AVIF",
    maxSize: "15 Mo",
    accept: "image/jpeg,image/png,image/webp,image/gif,image/avif,image/*",
    icon: "image",
  },
  video: {
    label: "Vidéo",
    extensions: "MP4, WebM, MOV, M4V, MKV",
    maxSize: "250 Mo",
    accept: "video/mp4,video/webm,video/quicktime,video/x-matroska,video/*",
    icon: "video",
  },
  audio: {
    label: "Audio / Musique",
    extensions: "MP3, WAV, M4A, OGG, AAC, FLAC",
    maxSize: "50 Mo",
    accept: "audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a,audio/ogg,audio/aac,audio/*",
    icon: "music",
  },
  logo: {
    label: "Logo du ministère",
    extensions: "PNG, JPG, WebP, SVG",
    maxSize: "8 Mo",
    accept: "image/png,image/jpeg,image/webp,image/svg+xml,image/*",
    icon: "star",
  },
};

function humanSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  return `${(bytes / 1024 / 1024).toFixed(1)} Mo`;
}

export function MediaLibrary({ initialAssets = [] }: { initialAssets?: ClientAsset[] }) {
  const [assets, setAssets] = useState<ClientAsset[]>(initialAssets);
  const [kind, setKind] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Import manuel
  const [uploadKind, setUploadKind] = useState<"image" | "video" | "audio" | "logo">("image");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [customTitle, setCustomTitle] = useState("");
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [report, setReport] = useState<{ title: string; lines: string[]; ok: boolean } | null>(null);
  const [preview, setPreview] = useState<ClientAsset | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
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

  // Si aucun asset initial n'a été fourni, on charge depuis l'API au montage
  useEffect(() => {
    if (initialAssets.length === 0) {
      void load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleManualSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedFile) {
      notify("Veuillez d'abord choisir un fichier", "error");
      return;
    }

    setUploading(true);
    const form = new FormData();
    form.set("file", selectedFile);
    form.set("kind", uploadKind);
    form.set("title", customTitle.trim() || selectedFile.name.replace(/\.[^.]+$/, ""));

    try {
      const result = await api.post<{ asset: ClientAsset; report: string[] }>("/api/media", form);
      setAssets((prev) => [result.asset, ...prev.filter((a) => a.id !== result.asset.id)]);
      setReport({ title: result.asset.title, lines: result.report, ok: true });
      notify(`« ${result.asset.title} » importé et validé avec succès`);
      setSelectedFile(null);
      setCustomTitle("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      const message = err instanceof Error ? err.message : "Fichier rejeté par le contrôle";
      setReport({ title: selectedFile.name, lines: [message], ok: false });
      notify(message, "error");
    } finally {
      setUploading(false);
    }
  };

  const handleBatchUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    let successCount = 0;

    for (const file of Array.from(files)) {
      const form = new FormData();
      form.set("file", file);
      form.set("kind", uploadKind);
      form.set("title", file.name.replace(/\.[^.]+$/, ""));

      try {
        const result = await api.post<{ asset: ClientAsset; report: string[] }>("/api/media", form);
        setAssets((prev) => [result.asset, ...prev.filter((a) => a.id !== result.asset.id)]);
        successCount += 1;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Fichier rejeté";
        notify(`${file.name} : ${message}`, "error");
      }
    }

    if (successCount > 0) {
      notify(`${successCount} fichier(s) importé(s) avec succès`);
    }
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const remove = async (asset: ClientAsset) => {
    if (!window.confirm(`Supprimer « ${asset.title} » de la bibliothèque ?`)) return;
    try {
      await api.del(`/api/media/${asset.id}`);
      setAssets((prev) => prev.filter((row) => row.id !== asset.id));
      notify("Média supprimé (détaché des campagnes associées)");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur", "error");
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
    notify(ok ? "Lien du fichier copié" : "Impossible de copier", ok ? "ok" : "error");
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
        asset.mimeType.toLowerCase().includes(q)
      );
    });
  }, [assets, kind, search]);

  const totalBytes = useMemo(
    () => assets.reduce((total, asset) => total + asset.bytes, 0),
    [assets],
  );

  const currentDetail = KIND_DETAILS[uploadKind];

  return (
    <div>
      {element}

      {/* Titre et en-tête */}
      <SectionTitle
        title="Bibliothèque multimédia"
        subtitle="Importez vos photos, vidéos, musiques d'ambiance et logos. Chaque fichier est contrôlé et sécurisé avant enregistrement."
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
      {/*  ZONE D'IMPORTATION MANUELLE (Très visible, claire et intuitive) */}
      {/* ============================================================ */}
      <div className="panel mb-8 overflow-hidden border-2 border-gold-400/30 bg-gradient-to-b from-night-850 to-night-950 p-6 shadow-xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-gold-400/15 pb-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-gold-400/20 text-gold-300">
              <Icon name="upload" className="h-5 w-5" />
            </span>
            <div>
              <h2 className="serif text-xl font-semibold text-cream">Importer un média manuellement</h2>
              <p className="text-xs text-cream/60">
                Sélectionnez le type de média, choisissez votre fichier sur votre ordinateur, puis validez.
              </p>
            </div>
          </div>

          {/* Onglets de sélection du type à importer */}
          <div className="flex flex-wrap gap-1 rounded-xl bg-black/40 p-1">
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
                    ? "btn-gold shadow-md"
                    : "text-cream/70 hover:bg-white/10 hover:text-cream",
                )}
              >
                <Icon name={KIND_DETAILS[k].icon} className="h-3.5 w-3.5" />
                <span>{KIND_DETAILS[k].label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Zone interactive de Drop / Sélection */}
        <form onSubmit={handleManualSubmit} className="space-y-4">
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
                if (files.length === 1) {
                  setSelectedFile(files[0]);
                  setCustomTitle(files[0].name.replace(/\.[^.]+$/, ""));
                } else {
                  void handleBatchUpload(files);
                }
              }
            }}
            onClick={() => fileInputRef.current?.click()}
            className={cn(
              "group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-all",
              isDragging
                ? "border-gold-300 bg-gold-400/20 scale-[1.01]"
                : selectedFile
                  ? "border-emerald-400/50 bg-emerald-950/20"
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
                  if (files.length === 1) {
                    setSelectedFile(files[0]);
                    setCustomTitle(files[0].name.replace(/\.[^.]+$/, ""));
                  } else {
                    void handleBatchUpload(files);
                  }
                }
              }}
            />

            <span className="grid h-16 w-16 place-items-center rounded-full border border-gold-400/40 bg-gold-400/15 text-gold-300 group-hover:scale-110 transition-transform">
              <Icon name={currentDetail.icon} className="h-8 w-8" />
            </span>

            {selectedFile ? (
              <div className="mt-4">
                <span className="badge badge-green mb-2">Fichier sélectionné</span>
                <p className="serif text-xl font-semibold text-cream">{selectedFile.name}</p>
                <p className="mt-1 text-xs text-cream/60">
                  Taille : <strong className="text-gold-200">{humanSize(selectedFile.size)}</strong> · Type :{" "}
                  {selectedFile.type || "non spécifié"}
                </p>
                <p className="mt-2 text-[0.7rem] text-gold-300/80 underline">
                  Cliquez ici pour choisir un autre fichier
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-1.5">
                <p className="serif text-xl font-semibold text-cream">
                  Cliquez ici pour sélectionner un fichier <span className="gold-text">{currentDetail.label}</span>
                </p>
                <p className="text-xs text-cream/60">ou glissez-déposez le fichier directement dans cette zone</p>
                <div className="pt-2 flex flex-wrap justify-center gap-2 text-[0.72rem] text-cream/45">
                  <span className="badge badge-muted">Formats : {currentDetail.extensions}</span>
                  <span className="badge badge-gold">Taille max : {currentDetail.maxSize}</span>
                </div>
              </div>
            )}
          </div>

          {/* Saisie du titre et bouton d'action */}
          {selectedFile ? (
            <div className="anim-rise panel-soft flex flex-wrap items-end gap-3 p-4">
              <div className="min-w-[260px] flex-1">
                <Field
                  label="Titre personnalisé pour ce média (facultatif)"
                  hint="Par défaut, le nom du fichier sera utilisé comme titre."
                >
                  <input
                    className="input"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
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
                    setCustomTitle("");
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  disabled={uploading}
                >
                  Annuler
                </button>
                <button type="submit" className="btn btn-gold" disabled={uploading}>
                  {uploading ? <Spinner className="h-4 w-4" /> : <Icon name="check" className="h-4 w-4" />}
                  {uploading ? "Contrôle & enregistrement..." : "Valider et importer ce média"}
                </button>
              </div>
            </div>
          ) : null}
        </form>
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
            placeholder="Rechercher par nom..."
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
              : "Utilisez le formulaire ci-dessus pour importer une photo, une vidéo, un fichier audio ou un logo."
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredAssets.map((asset) => (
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

                <span className="badge badge-gold absolute left-2 top-2 text-[0.65rem] shadow">
                  {asset.kind === "image"
                    ? "Photo"
                    : asset.kind === "video"
                      ? "Vidéo"
                      : asset.kind === "audio"
                        ? "Audio"
                        : "Logo"}
                </span>
              </div>

              {/* Détails du fichier */}
              <div className="flex flex-1 flex-col p-4">
                <p className="serif truncate text-base font-semibold text-cream" title={asset.title}>
                  {asset.title}
                </p>
                <p className="mt-0.5 truncate text-[0.72rem] text-cream/50" title={asset.originalName}>
                  {asset.originalName} · {humanSize(asset.bytes)}
                </p>

                <div className="mt-3 flex flex-wrap gap-1">
                  <span className={cn("badge text-[0.65rem]", asset.status === "validated" ? "badge-green" : "badge-red")}>
                    <Icon name={asset.status === "validated" ? "check" : "alert"} className="h-3 w-3" />
                    {asset.status === "validated" ? "Contrôlé OK" : "Rejeté"}
                  </span>
                  <span className="badge badge-muted text-[0.65rem]">.{asset.originalName.split(".").pop()}</span>
                </div>

                {/* Boutons d'action */}
                <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-4">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm text-xs !px-2"
                    onClick={() => setPreview(asset)}
                    title="Voir les détails et le rapport de contrôle"
                  >
                    <Icon name="info" className="h-3.5 w-3.5" />
                    <span>Détails</span>
                  </button>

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
                    onClick={() => void remove(asset)}
                    title="Supprimer ce média"
                  >
                    <Icon name="trash" className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal Détails Média */}
      <Modal open={Boolean(preview)} onClose={() => setPreview(null)} title={`Détail — ${preview?.title ?? ""}`}>
        {preview ? (
          <div className="space-y-4">
            <div className="panel-soft p-4">
              <p className="label">Rapport de contrôle</p>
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
                ["Type", preview.kind],
                ["Format MIME", preview.mimeType],
                ["Taille sur disque", humanSize(preview.bytes)],
                ["Empreinte SHA-256", preview.sha256.slice(0, 16) + "…"],
                ["Nom d'origine", preview.originalName],
                ["Clé de stockage", preview.storageKey],
              ].map(([lbl, val]) => (
                <div key={lbl} className="panel-soft px-3 py-2">
                  <dt className="text-cream/45">{lbl}</dt>
                  <dd className="truncate font-mono text-cream/90">{val}</dd>
                </div>
              ))}
            </dl>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void handleCopyUrl(preview.url)}>
                <Icon name="link" className="h-4 w-4" /> Copier l&apos;URL
              </button>
              <a href={preview.url} target="_blank" rel="noreferrer" className="btn btn-gold btn-sm">
                <Icon name="external" className="h-4 w-4" /> Ouvrir le fichier
              </a>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Modal Résultat du contrôle après upload */}
      <Modal open={Boolean(report)} onClose={() => setReport(null)} title="Résultat de l'importation">
        {report ? (
          <div className="space-y-3">
            <p className="serif text-lg text-cream">{report.title}</p>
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
            <div className="flex justify-end pt-3">
              <button type="button" className="btn btn-gold btn-sm" onClick={() => setReport(null)}>
                Fermer
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
