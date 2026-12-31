import { existsSync, readFileSync } from "fs";
import path from "path";
import { or, eq, ilike } from "drizzle-orm";
import { UPLOAD_ROOT, persistBuffer } from "@/lib/media";
import { ensureSeed } from "@/db/seed";
import { db } from "@/db";
import { mediaAssets } from "@/db/schema";
import { getSettings } from "@/lib/settings";
import { OFFICIAL_LOGO_BASE64 } from "@/lib/branding-logo";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function resolveKey(segments: string[]): string | null {
  const key = segments.filter(Boolean).join("/");
  if (!key) return null;
  const full = path.resolve(UPLOAD_ROOT, key.replace(/[^a-zA-Z0-9._/-]/g, ""));
  if (!full.startsWith(path.resolve(UPLOAD_ROOT))) return null;
  if (!existsSync(/* turbopackIgnore: true */ full)) return null;
  return full;
}

const TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".m4v": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".ogv": "video/ogg",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".oga": "audio/ogg",
  ".aac": "audio/aac",
  ".flac": "audio/flac",
};

const FALLBACK_PHOTO_JPG = path.join(process.cwd(), "public", "demo", "carte-etoiles.jpg");
const FALLBACK_AUDIO_WAV = path.join(process.cwd(), "public", "audio", "ambiance-vino.wav");

function sliceBufferForRange(
  buffer: Buffer,
  mimeType: string,
  rangeHeader: string | null,
): Response {
  const total = buffer.length;
  if (rangeHeader) {
    const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
    if (match) {
      const start = match[1] ? parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(parseInt(match[2], 10), total - 1) : total - 1;
      if (start < total && end >= start) {
        const sliced = buffer.subarray(start, end + 1);
        return new Response(new Uint8Array(sliced), {
          status: 206,
          headers: {
            "content-type": mimeType,
            "content-length": String(sliced.length),
            "content-range": `bytes ${start}-${end}/${total}`,
            "accept-ranges": "bytes",
            "cache-control": "public, max-age=31536000, immutable",
          },
        });
      }
    }
  }

  return new Response(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "content-type": mimeType,
      "content-length": String(total),
      "accept-ranges": "bytes",
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
}

export async function GET(request: Request, ctx: { params: Promise<{ key?: string[] }> }) {
  await ensureSeed();
  const { key } = await ctx.params;
  const segments = (key ?? []).map(decodeURIComponent);
  const rawKey = segments.join("/");
  const lastSeg = segments[segments.length - 1] || "";

  // 1. Chercher d'abord le fichier sur le disque local avec lecture de buffer robuste
  const full: string | null = resolveKey(segments);

  if (full) {
    try {
      const buffer = readFileSync(/* turbopackIgnore: true */ full);
      const ext = path.extname(full).toLowerCase();
      const mimeType = TYPES[ext] ?? "application/octet-stream";
      return sliceBufferForRange(buffer, mimeType, request.headers.get("range"));
    } catch (err) {
      console.warn("[files] Erreur lecture disque :", err);
    }
  }

  // 2. Si le fichier physique est absent du disque (Vercel ou conteneur redémarré),
  //    recherche dans PostgreSQL avec clause WHERE sécurisée (aucun cast invalide de UUID)
  const isUuid = UUID_REGEX.test(lastSeg);
  const whereConditions = [
    eq(mediaAssets.storageKey, rawKey),
    ilike(mediaAssets.storageKey, `%${lastSeg}`),
    eq(mediaAssets.sha256, lastSeg),
  ];
  if (isUuid) {
    whereConditions.push(eq(mediaAssets.id, lastSeg));
  }

  try {
    const rows = await db
      .select()
      .from(mediaAssets)
      .where(or(...whereConditions))
      .limit(1);

    const asset = rows[0];
    if (asset) {
      // Si c'est une URL externe (Cloudinary, Dropbox, S3, etc.)
      if (asset.storageKey.startsWith("http://") || asset.storageKey.startsWith("https://")) {
        return Response.redirect(asset.storageKey, 302);
      }

      // Si le binaire est sauvegardé en base PostgreSQL (Neon)
      if (asset.dataBase64) {
        const buffer = Buffer.from(asset.dataBase64, "base64");
        try {
          persistBuffer(buffer, asset.storageKey);
        } catch {
          /* silencieux sur filesystem en lecture seule */
        }
        return sliceBufferForRange(
          buffer,
          asset.mimeType || "application/octet-stream",
          request.headers.get("range"),
        );
      }
    }
  } catch (err) {
    console.error("[files] Erreur lecture PostgreSQL :", err);
  }

  // 3. Replis de secours intelligents garantissant zéro image, audio ou logo brisé :
  const isLogo = segments.some((s) => s.toLowerCase().includes("logo"));
  if (isLogo) {
    try {
      const settings = await getSettings();
      if (settings?.logoData && settings.logoData.startsWith("data:")) {
        const match = /^data:([^;]+);base64,(.+)$/.exec(settings.logoData);
        if (match) {
          const buf = Buffer.from(match[2], "base64");
          return sliceBufferForRange(buf, match[1] || "image/png", request.headers.get("range"));
        }
      }
    } catch {
      /* silencieux */
    }
    // Logo officiel garanti en mémoire
    const buf = Buffer.from(OFFICIAL_LOGO_BASE64, "base64");
    return sliceBufferForRange(buf, "image/png", request.headers.get("range"));
  }

  const isImage = segments.some((s) => s.toLowerCase().includes("image"));
  if (isImage && existsSync(FALLBACK_PHOTO_JPG)) {
    try {
      const buf = readFileSync(FALLBACK_PHOTO_JPG);
      return sliceBufferForRange(buf, "image/jpeg", request.headers.get("range"));
    } catch {
      /* silencieux */
    }
  }

  const isAudio = segments.some((s) => s.toLowerCase().includes("audio"));
  if (isAudio && existsSync(FALLBACK_AUDIO_WAV)) {
    try {
      const buf = readFileSync(FALLBACK_AUDIO_WAV);
      return sliceBufferForRange(buf, "audio/wav", request.headers.get("range"));
    } catch {
      /* silencieux */
    }
  }

  return new Response("Fichier introuvable", { status: 404 });
}

export async function HEAD(request: Request, ctx: { params: Promise<{ key?: string[] }> }) {
  return GET(request, ctx);
}
