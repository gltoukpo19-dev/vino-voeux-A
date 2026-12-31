import { createReadStream, existsSync, readFileSync, statSync } from "fs";
import path from "path";
import { or, eq } from "drizzle-orm";
import { UPLOAD_ROOT } from "@/lib/media";
import { ensureSeed } from "@/db/seed";
import { db } from "@/db";
import { mediaAssets } from "@/db/schema";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function resolveKey(segments: string[]): string | null {
  const key = segments.filter(Boolean).join("/");
  if (!key) return null;
  const full = path.resolve(UPLOAD_ROOT, key.replace(/[^a-zA-Z0-9._/-]/g, ""));
  if (!full.startsWith(path.resolve(UPLOAD_ROOT))) return null;
  if (!existsSync(/* turbopackIgnore: true */ full) || !statSync(/* turbopackIgnore: true */ full).isFile()) return null;
  return full;
}

const TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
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
};

const FALLBACK_LOGO = path.join(process.cwd(), "public", "branding", "vino-esvi-logo.jpg");

export async function GET(request: Request, ctx: { params: Promise<{ key?: string[] }> }) {
  await ensureSeed();
  const { key } = await ctx.params;
  const segments = (key ?? []).map(decodeURIComponent);

  let full: string | null = resolveKey(segments);
  if (!full && segments.length === 1) {
    const [asset] = await db
      .select()
      .from(mediaAssets)
      .where(or(eq(mediaAssets.id, segments[0]), eq(mediaAssets.sha256, segments[0])))
      .limit(1);
    if (asset) full = resolveKey(asset.storageKey.split("/"));
  }

  // Repli de secours pour les logos :
  // Si le fichier sur disque est introuvable (redémarrage de serveur éphémère / Vercel),
  // on lit le logo stocké dans PostgreSQL pour éviter toute image brisée ou 404.
  if (!full) {
    const isLogo = segments.some((s) => s.toLowerCase().includes("logo"));
    if (isLogo) {
      const settings = await getSettings();
      if (settings.logoData && settings.logoData.startsWith("data:")) {
        const match = /^data:([^;]+);base64,(.+)$/.exec(settings.logoData);
        if (match) {
          const mime = match[1];
          const buf = Buffer.from(match[2], "base64");
          return new Response(buf, {
            status: 200,
            headers: {
              "content-type": mime,
              "content-length": String(buf.length),
              "cache-control": "public, max-age=86400",
            },
          });
        }
      }
      if (existsSync(FALLBACK_LOGO)) {
        const buf = readFileSync(FALLBACK_LOGO);
        return new Response(buf, {
          status: 200,
          headers: {
            "content-type": "image/jpeg",
            "content-length": String(buf.length),
            "cache-control": "public, max-age=86400",
          },
        });
      }
    }
    return new Response("Fichier introuvable", { status: 404 });
  }

  const stat = statSync(/* turbopackIgnore: true */ full);
  const type = TYPES[path.extname(full).toLowerCase()] ?? "application/octet-stream";
  const range = request.headers.get("range");

  if (range) {
    const match = /bytes=(\d*)-(\d*)/.exec(range);
    const start = match?.[1] ? parseInt(match[1], 10) : 0;
    const end = match?.[2] ? Math.min(parseInt(match[2], 10), stat.size - 1) : stat.size - 1;
    if (start >= stat.size || end < start) {
      return new Response(null, { status: 416, headers: { "content-range": `bytes */${stat.size}` } });
    }
    const stream = createReadStream(/* turbopackIgnore: true */ full, { start, end });
    return new Response(stream as unknown as ReadableStream, {
      status: 206,
      headers: {
        "content-type": type,
        "content-length": String(end - start + 1),
        "content-range": `bytes ${start}-${end}/${stat.size}`,
        "accept-ranges": "bytes",
        "cache-control": "public, max-age=31536000, immutable",
      },
    });
  }

  const stream = createReadStream(/* turbopackIgnore: true */ full);
  return new Response(stream as unknown as ReadableStream, {
    status: 200,
    headers: {
      "content-type": type,
      "content-length": String(stat.size),
      "accept-ranges": "bytes",
      "cache-control": "public, max-age=86400, stale-while-revalidate=604800",
    },
  });
}
