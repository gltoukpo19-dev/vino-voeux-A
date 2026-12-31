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
  const settings = await getSettings();

  // 2. Si un logo personnalisé a été téléversé et stocké en base sous forme de data URL
  if (!reset && settings.logoData && settings.logoData.startsWith("data:")) {
    const match = /^data:([^;]+);base64,(.+)$/.exec(settings.logoData);
    if (match) {
      const mimeType = match[1] || "image/png";
      const buffer = Buffer.from(match[2], "base64");
      return new Response(buffer, {
        status: 200,
        headers: {
          "content-type": mimeType,
          "content-length": String(buffer.length),
          "cache-control": "public, max-age=31536000, stale-while-revalidate=86400",
        },
      });
    }
  }

  // 3. Si logoUrl pointe vers un fichier statique local ou externe
  if (
    !reset &&
    settings.logoUrl &&
    settings.logoUrl !== "/api/branding/logo" &&
    !settings.logoUrl.startsWith("/api/files/")
  ) {
    if (settings.logoUrl.startsWith("http://") || settings.logoUrl.startsWith("https://")) {
      return Response.redirect(settings.logoUrl, 302);
    }
    // Chemin local dans public/
    const cleanRel = settings.logoUrl.replace(/^\/+/, "");
    const localFile = path.join(process.cwd(), "public", cleanRel);
    if (existsSync(localFile)) {
      const buf = readFileSync(localFile);
      const ext = path.extname(localFile).toLowerCase();
      const mime =
        ext === ".png"
          ? "image/png"
          : ext === ".webp"
            ? "image/webp"
            : ext === ".svg"
              ? "image/svg+xml"
              : "image/jpeg";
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

  // 4. Logo original officiel du ministère (garantit qu'il n'y aura jamais d'erreur 404)
  if (existsSync(FALLBACK_PNG)) {
    const buf = readFileSync(FALLBACK_PNG);
    return new Response(buf, {
      status: 200,
      headers: {
        "content-type": "image/png",
        "content-length": String(buf.length),
        "cache-control": "public, max-age=31536000, immutable",
      },
    });
  }

  if (existsSync(FALLBACK_JPG)) {
    const buf = readFileSync(FALLBACK_JPG);
    return new Response(buf, {
      status: 200,
      headers: {
        "content-type": "image/jpeg",
        "content-length": String(buf.length),
        "cache-control": "public, max-age=86400",
      },
    });
  }

  return new Response("Logo introuvable", { status: 404 });
}
