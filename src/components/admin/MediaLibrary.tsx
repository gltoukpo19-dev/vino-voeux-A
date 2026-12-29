"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { EmptyState, Field, Icon, Modal, SectionTitle, Spinner, useToast } from "@/components/ui";
import { api } from "@/lib/client-api";
import type { ClientAsset } from "@/lib/client-types";
import { cn } from "@/lib/utils";

const KINDS = [
  { id: "all", label: "Tous", icon: "media" as const },
  { id: "image", label: "Photos", icon: "image" as const },
  { id: "video", label: "Vidéos", icon: "video" as const },
  { id: "audio", label: "Audios", icon: "music" as const },
  { id: "logo", label: "Logos", icon: "star" as const },
];

function humanSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  return `${(bytes / 1024 / 1024).toFixed(1)} Mo`;
}

export function MediaLibrary() {
  const [assets, setAssets] = useState<ClientAsset[]>([]);
  const [kind, setKind] = useState("all");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadKind, setUploadKind] = useState<"image" | "video" | "audio" | "logo">("image");
  const [report, setReport] = useState<{ title: string; lines: string[]; ok: boolean } | null>(null);
  const [preview, setPreview] = useState<ClientAsset | null>(null);
  const { notify, element } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<{ assets: ClientAsset[] }>(`/api/media${kind === "all" ? "" : `?kind=${kind}`}`);
      setAssets(data.assets);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur", "error");
    } finally {
      setLoading(false);
    }
  }, [kind, notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const onUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    let lastReport: { title: string; lines: string[]; ok: boolean } | null = null;
    for (const file of Array.from(files)) {
      const form = new FormData();
      form.set("file", file);
      form.set("kind", uploadKind);
      form.set("title", file.name.replace(/\.[^.]+$/, ""));
      try {
        const result = await api.post<{ asset: ClientAsset; report: string[] }>("/api/media", form);
        lastReport = { title: result.asset.title, lines: result.report, ok: true };
        notify(`${result.asset.title} enregistré après contrôle`);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Fichier rejeté";
        lastReport = { title: file.name, lines: [message], ok: false };
        notify(`${file.name} : ${message}`, "error");
      }
    }
    setReport(lastReport);
    setUploading(false);
    await load();
  };

  const remove = async (asset: ClientAsset) => {
    if (!window.confirm(`Supprimer « ${asset.title} » de la bibliothèque ?`)) return;
    try {
      await api.del(`/api/media/${asset.id}`);
      setAssets((prev) => prev.filter((row) => row.id !== asset.id));
      notify("Média supprimé (détaché des campagnes qui l'utilisaient)");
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

  const totals = useMemo(
    () => ({
      all: assets.length,
      size: assets.reduce((total, asset) => total + asset.bytes, 0),
    }),
    [assets],
  );

  return (
    <div>
      {element}
      <SectionTitle
        title="Bibliothèque multimédia"
        subtitle="Importez photos, vidéos, fichiers audio et logos. Chaque fichier est contrôlé avant enregistrement : extension, type MIME, taille maximale et signature binaire réelle."
        icon="media"
        action={
          <span className="badge badge-gold">
            {totals.all} fichier(s) · {humanSize(totals.size)}
          </span>
        }
      />

      <div className="panel mb-5 flex flex-wrap items-end gap-4 p-4">
        <div className="min-w-[240px] flex-1">
          <Field label="Type de fichier à importer">
            <div className="flex flex-wrap gap-2">
              {(["image", "video", "audio", "logo"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setUploadKind(value)}
                  className={cn("btn btn-sm", uploadKind === value ? "btn-gold" : "btn-ghost")}
                >
                  {value === "image" ? "Photo" : value === "video" ? "Vidéo" : value === "audio" ? "Audio" : "Logo"}
                </button>
              ))}
            </div>
          </Field>
        </div>
        <label className="btn btn-gold cursor-pointer">
          {uploading ? <Spinner className="h-4 w-4" /> : <Icon name="upload" className="h-4 w-4" />}
          {uploading ? "Contrôle en cours…" : "Importer des fichiers"}
          <input
            type="file"
            multiple
            className="hidden"
            accept={
              uploadKind === "image" || uploadKind === "logo"
                ? "image/*"
                : uploadKind === "video"
                  ? "video/*"
                  : "audio/*"
            }
            onChange={(event) => void onUpload(event.target.files)}
          />
        </label>
        <p className="w-full text-xs text-cream/45">
          Tailles maximales : photo 12 Mo · vidéo 200 Mo · audio 30 Mo · logo 6 Mo. Les fichiers non conformes sont
          rejetés avec le détail du contrôle.
        </p>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {KINDS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setKind(item.id)}
            className={cn("btn btn-sm", kind === item.id ? "btn-gold" : "btn-ghost")}
          >
            <Icon name={item.icon} className="h-4 w-4" /> {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="panel flex items-center justify-center gap-3 py-16 text-cream/60">
          <Spinner className="h-5 w-5" /> Chargement de la bibliothèque…
        </div>
      ) : assets.length === 0 ? (
        <EmptyState
          icon="media"
          title="Bibliothèque vide"
          description="Importez une photographie, une vidéo ou une musique d'ambiance pour vos cartes de vœux."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {assets.map((asset) => (
            <article key={asset.id} className="panel overflow-hidden">
              <div className="relative h-40 bg-night-950">
                {asset.kind === "image" || asset.kind === "logo" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={asset.url} alt={asset.title} className="h-full w-full object-cover" loading="lazy" />
                ) : asset.kind === "video" ? (
                  <video src={asset.url} className="h-full w-full object-cover" muted preload="metadata" />
                ) : (
                  <div className="flex h-full items-center justify-center gap-2 text-gold-300">
                    <Icon name="music" className="h-8 w-8" />
                    <audio src={asset.url} controls className="h-8 w-40" preload="none" />
                  </div>
                )}
                <span className="absolute left-2 top-2 badge badge-gold">
                  {asset.kind === "image" ? "Photo" : asset.kind === "video" ? "Vidéo" : asset.kind === "audio" ? "Audio" : "Logo"}
                </span>
              </div>
              <div className="space-y-2 p-4">
                <p className="truncate text-sm font-medium text-cream" title={asset.title}>
                  {asset.title}
                </p>
                <p className="truncate text-xs text-cream/45">
                  {asset.originalName} · {humanSize(asset.bytes)} · {asset.mimeType}
                </p>
                <div className="flex flex-wrap gap-1">
                  <span className={cn("badge", asset.status === "validated" ? "badge-green" : "badge-red")}>
                    <Icon name={asset.status === "validated" ? "check" : "alert"} className="h-3 w-3" />
                    {asset.status === "validated" ? "Contrôlé" : "Rejeté"}
                  </span>
                  <span className="badge badge-muted">{asset.controlReport.length} contrôle(s)</span>
                </div>
                <div className="flex flex-wrap gap-1 pt-1">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPreview(asset)}>
                    <Icon name="info" className="h-3.5 w-3.5" /> Détails
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      const next = window.prompt("Nouveau titre", asset.title);
                      if (next && next.trim()) void rename(asset, next.trim());
                    }}
                  >
                    <Icon name="edit" className="h-3.5 w-3.5" /> Renommer
                  </button>
                  <button type="button" className="btn btn-danger btn-sm ml-auto" onClick={() => void remove(asset)}>
                    <Icon name="trash" className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal open={Boolean(preview)} onClose={() => setPreview(null)} title={`Détail — ${preview?.title ?? ""}`}>
        {preview ? (
          <div className="space-y-3">
            <div className="panel-soft p-3">
              <p className="label">Rapport de contrôle</p>
              <ul className="space-y-1 text-xs text-cream/75">
                {preview.controlReport.map((line) => (
                  <li key={line} className="flex items-start gap-2">
                    <Icon name="check" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-300" />
                    {line}
                  </li>
                ))}
              </ul>
            </div>
            <dl className="grid grid-cols-2 gap-2 text-xs">
              {[
                ["Type", preview.kind],
                ["MIME", preview.mimeType],
                ["Taille", humanSize(preview.bytes)],
                ["Empreinte SHA-256", preview.sha256.slice(0, 18) + "…"],
                ["Chemin", preview.storageKey],
              ].map(([label, value]) => (
                <div key={label} className="panel-soft px-3 py-2">
                  <dt className="text-cream/45">{label}</dt>
                  <dd className="truncate text-cream/85">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="text-xs text-cream/50">URL interne : {preview.url}</p>
          </div>
        ) : null}
      </Modal>

      <Modal open={Boolean(report)} onClose={() => setReport(null)} title="Résultat du contrôle">
        {report ? (
          <div className="space-y-3">
            <p className="text-sm text-cream/80">{report.title}</p>
            <ul className="space-y-1 text-xs">
              {report.lines.map((line) => (
                <li
                  key={line}
                  className={cn(
                    "flex items-start gap-2 rounded-lg px-3 py-2",
                    report.ok ? "bg-emerald-500/10 text-emerald-100/85" : "bg-rose-500/10 text-rose-100/85",
                  )}
                >
                  <Icon name={report.ok ? "check" : "alert"} className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {line}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
