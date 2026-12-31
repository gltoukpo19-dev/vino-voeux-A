import { existsSync, readFileSync } from "fs";
import path from "path";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const FALLBACK_PNG = path.join(process.cwd(), "public", "branding", "vino-esvi-logo.png");
const FALLBACK_JPG = path.join(process.cwd(), "public", "branding", "vino-esvi-logo.jpg");

export async function GET(request: Request) {
  const url = new URL(request.url);
  const reset = url.searchParams.get("default") === "1";

  // 1. Lire la configuration depuis PostgreSQL (Neon)
  let settings;
  try {
    settings = await getSettings();
  } catch {
    settings = null;
  }

  // 2. Si un logo personnalisé a été téléversé et stocké en base sous forme de data URL
  if (!reset && settings?.logoData && settings.logoData.startsWith("data:")) {
    const match = /^data:([^;]+);base64,(.+)$/.exec(settings.logoData);
    if (match) {
      const mimeType = match[1] || "image/png";
      const buffer = Buffer.from(match[2], "base64");
      return new Response(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "content-type": mimeType,
          "content-length": String(buffer.length),
          "cache-control": "public, max-age=31536000, stale-while-revalidate=86400",
        },
      });
    }
  }

  // 3. Si un chemin statique ou URL externe est configuré
  if (
    !reset &&
    settings?.logoUrl &&
    settings.logoUrl !== "/api/branding/logo" &&
    !settings.logoUrl.startsWith("/api/files/")
  ) {
    if (settings.logoUrl.startsWith("http://") || settings.logoUrl.startsWith("https://")) {
      return Response.redirect(settings.logoUrl, 302);
    }
  }

  // 4. Logo original officiel du ministère (garantie absolue) :
  // Si le fichier physique existe sur le disque, on le sert directement.
  if (existsSync(FALLBACK_PNG)) {
    try {
      const buf = readFileSync(FALLBACK_PNG);
      return new Response(new Uint8Array(buf), {
        status: 200,
        headers: {
          "content-type": "image/png",
          "content-length": String(buf.length),
          "cache-control": "public, max-age=31536000, immutable",
        },
      });
    } catch {
      /* silencieux */
    }
  }

  if (existsSync(FALLBACK_JPG)) {
    try {
      const buf = readFileSync(FALLBACK_JPG);
      return new Response(new Uint8Array(buf), {
        status: 200,
        headers: {
          "content-type": "image/jpeg",
          "content-length": String(buf.length),
          "cache-control": "public, max-age=86400",
        },
      });
    } catch {
      /* silencieux */
    }
  }

  // 5. Redirection de secours vers l'asset statique servi par Next.js / Vercel CDN
  return Response.redirect(new URL("/branding/vino-esvi-logo.png", request.url), 302);
}
