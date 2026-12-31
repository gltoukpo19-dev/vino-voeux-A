import { OFFICIAL_LOGO_BASE64 } from "@/lib/branding-logo";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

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

  // 3. Logo officiel original garanti en mémoire (zéro dépendance disque, zéro erreur 404 sur Vercel)
  const officialBuf = Buffer.from(OFFICIAL_LOGO_BASE64, "base64");
  return new Response(new Uint8Array(officialBuf), {
    status: 200,
    headers: {
      "content-type": "image/png",
      "content-length": String(officialBuf.length),
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
}
