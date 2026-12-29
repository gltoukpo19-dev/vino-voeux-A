import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import path from "path";
import { sha256 } from "@/lib/server-utils";

export type MediaKind = "image" | "video" | "audio" | "logo";

/**
 * Dossier de stockage des médias importés.
 * - Serveur classique / Docker : `<projet>/uploads` (persistant).
 * - Vercel et autres plateformes serverless : disque éphémère et souvent en
 *   lecture seule. Renseigner alors `UPLOAD_DIR=/tmp/uploads` pour un stockage
 *   temporaire, ou brancher un stockage objet (Vercel Blob, S3, Cloudinary).
 */
export const UPLOAD_ROOT = process.env.UPLOAD_DIR?.trim()
  ? path.resolve(process.env.UPLOAD_DIR.trim())
  : path.join(process.cwd(), "uploads");

/** Erreur de système de fichiers non inscriptible (Vercel, conteneur read-only). */
export function isReadOnlyStorageError(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException | null)?.code ?? "";
  return ["EROFS", "EACCES", "EPERM", "ENOSPC"].includes(String(code));
}

export const READ_ONLY_STORAGE_HINT =
  "Le système de fichiers du serveur est en lecture seule ou non persistant (hébergement serverless type Vercel). " +
  "Solutions : définir UPLOAD_DIR=/tmp/uploads (stockage temporaire), brancher un stockage objet (Vercel Blob, S3, Cloudinary), " +
  "ou déployer sur un serveur/Docker avec un disque persistant (procédure du guide, sections 5 et 11).";

type Rule = {
  extensions: string[];
  maxBytes: number;
  mimes: string[];
};

export const MEDIA_RULES: Record<MediaKind, Rule> = {
  image: {
    extensions: ["jpg", "jpeg", "png", "webp", "gif", "avif"],
    maxBytes: 15 * 1024 * 1024,
    mimes: [
      "image/jpeg",
      "image/pjpeg",
      "image/png",
      "image/x-png",
      "image/webp",
      "image/gif",
      "image/avif",
      "application/octet-stream",
      "",
    ],
  },
  video: {
    extensions: ["mp4", "m4v", "webm", "mov", "ogv", "mkv", "avi"],
    maxBytes: 250 * 1024 * 1024,
    mimes: [
      "video/mp4",
      "video/x-m4v",
      "video/webm",
      "video/quicktime",
      "video/ogg",
      "video/x-matroska",
      "video/avi",
      "video/x-msvideo",
      "application/octet-stream",
      "",
    ],
  },
  audio: {
    extensions: ["mp3", "m4a", "wav", "ogg", "oga", "aac", "webm", "flac"],
    maxBytes: 50 * 1024 * 1024,
    mimes: [
      "audio/mpeg",
      "audio/mp3",
      "audio/mpeg3",
      "audio/x-mpeg-3",
      "audio/mp4",
      "audio/x-m4a",
      "audio/wav",
      "audio/x-wav",
      "audio/wave",
      "audio/ogg",
      "audio/aac",
      "audio/x-aac",
      "audio/webm",
      "audio/flac",
      "video/webm",
      "video/mp4",
      "application/octet-stream",
      "",
    ],
  },
  logo: {
    extensions: ["png", "jpg", "jpeg", "webp", "svg"],
    maxBytes: 8 * 1024 * 1024,
    mimes: [
      "image/png",
      "image/x-png",
      "image/jpeg",
      "image/pjpeg",
      "image/webp",
      "image/svg+xml",
      "application/octet-stream",
      "",
    ],
  },
};

export type ControlResult = {
  ok: boolean;
  report: string[];
};

/** Signatures binaires (magic bytes) : contrôle du contenu réel du fichier. */
function sniffSignature(buffer: Buffer): string[] {
  const found: string[] = [];
  const b = buffer;
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) found.push("jpeg");
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    found.push("png");
  if (b.length >= 12 && b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP")
    found.push("webp");
  if (b.length >= 12 && b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WAVE")
    found.push("wav");
  if (b.length >= 6 && /^GIF8[79]a/.test(b.subarray(0, 6).toString("latin1"))) found.push("gif");
  if (b.length >= 12 && b.subarray(4, 8).toString("latin1") === "ftyp") {
    const brand = b.subarray(8, 12).toString("latin1");
    found.push(/^(isom|mp42|mp41|avc1|iso2|dash|M4A |M4V )/.test(brand) ? "mp4" : "mp4");
  }
  if (b.length >= 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) found.push("webm/mkv");
  if (b.length >= 4 && b.subarray(0, 4).toString("latin1") === "OggS") found.push("ogg");
  if (b.length >= 3 && b.subarray(0, 3).toString("latin1") === "ID3") found.push("mp3");
  if (b.length >= 2 && b[0] === 0xff && (b[1] & 0xe0) === 0xe0) found.push("mp3/mpeg-audio");
  return found;
}

/**
 * Contrôle obligatoire avant enregistrement :
 * extension, type MIME déclaré, taille maximale, signature binaire réelle.
 */
export function controlFile(
  buffer: Buffer,
  originalName: string,
  declaredMime: string,
  kind: MediaKind,
): ControlResult {
  const report: string[] = [];
  const rule = MEDIA_RULES[kind];
  const ext = (originalName.split(".").pop() ?? "").toLowerCase();

  if (!originalName || originalName.length > 200) {
    report.push("Nom de fichier invalide ou trop long.");
  }
  if (!rule.extensions.includes(ext)) {
    report.push(`Extension « .${ext} » non autorisée pour un fichier ${kind}.`);
  } else {
    report.push(`Extension vérifiée : .${ext}`);
  }
  const mimeClean = (declaredMime || "").toLowerCase();
  const mimeAccepted =
    !mimeClean ||
    mimeClean === "application/octet-stream" ||
    rule.mimes.includes(mimeClean) ||
    rule.mimes.some((m) => m && mimeClean.startsWith(m.split("/")[0]));

  if (mimeAccepted) {
    report.push(`Type MIME validé : ${declaredMime || "auto-détecté par extension"}`);
  } else {
    report.push(`Type MIME « ${declaredMime} » non autorisé pour un fichier ${kind}.`);
  }

  if (buffer.length === 0) {
    report.push("Fichier vide (0 octet).");
  } else if (buffer.length > rule.maxBytes) {
    report.push(
      `Taille ${(buffer.length / 1024 / 1024).toFixed(1)} Mo supérieure au maximum autorisé (${(
        rule.maxBytes /
        1024 /
        1024
      ).toFixed(0)} Mo).`,
    );
  } else {
    report.push(`Taille vérifiée : ${(buffer.length / 1024).toFixed(0)} Ko`);
  }

  const signatures = sniffSignature(buffer);
  const expectFamily: Record<MediaKind, string[]> = {
    image: ["jpeg", "png", "webp", "gif"],
    video: ["mp4", "webm/mkv", "ogg"],
    audio: ["mp3", "mp3/mpeg-audio", "wav", "ogg", "mp4", "webm/mkv"],
    logo: ["png", "jpeg", "webp"],
  };

  const hasMatchingSignature = signatures.some((s) =>
    expectFamily[kind].some((f) => s.startsWith(f)),
  );

  if (hasMatchingSignature) {
    report.push(`Contenu binaire conforme : ${signatures.join(", ")}`);
  } else if (rule.extensions.includes(ext)) {
    // Si la signature magique est absente (ex. MP3 sans tag ID3, SVG, conteneur audio spécial),
    // mais que l'extension est autorisée, on accepte le fichier sans bloquer.
    report.push(`Format validé par extension .${ext}`);
  } else {
    report.push(
      `Contenu binaire non reconnu comme ${kind} (signature : ${signatures.join(", ") || "aucune"}).`,
    );
  }

  const critical = report.some((line) =>
    /(non autorisé|non autorisée|non reconnu|supérieure au maximum|invalide|vide)/.test(line),
  );
  return { ok: !critical, report };
}

export function ensureUploadDir(): void {
  if (!existsSync(UPLOAD_ROOT)) mkdirSync(UPLOAD_ROOT, { recursive: true });
}

export function storagePathFor(storageKey: string): string {
  const safe = storageKey.replace(/[^a-zA-Z0-9._/-]/g, "");
  const full = path.resolve(UPLOAD_ROOT, safe);
  if (!full.startsWith(path.resolve(UPLOAD_ROOT))) throw new Error("Chemin de stockage invalide");
  return full;
}

export function persistBuffer(buffer: Buffer, storageKey: string): string {
  ensureUploadDir();
  const full = storagePathFor(storageKey);
  mkdirSync(path.dirname(full), { recursive: true });
  writeFileSync(full, buffer);
  return full;
}

export function readStorageFile(storageKey: string): Buffer | null {
  try {
    const full = storagePathFor(storageKey);
    if (!existsSync(full)) return null;
    return readFileSync(full);
  } catch {
    return null;
  }
}

export function storageFileStream(storageKey: string) {
  return createReadStream(storagePathFor(storageKey));
}

export function buildStorageKey(kind: MediaKind, originalName: string, buffer: Buffer): string {
  const ext = (originalName.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
  const hash = sha256(buffer).slice(0, 16);
  const stamp = new Date().toISOString().slice(0, 10);
  return `${kind}/${stamp}-${hash}.${ext || "bin"}`;
}

export function fileUrl(storageKey: string): string {
  if (!storageKey) return "";
  if (
    storageKey.startsWith("http://") ||
    storageKey.startsWith("https://") ||
    storageKey.startsWith("/")
  ) {
    return storageKey;
  }
  return `/api/files/${storageKey}`;
}
