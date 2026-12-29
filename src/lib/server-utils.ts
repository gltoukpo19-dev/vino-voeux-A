import { createHash, randomBytes } from "crypto";
import { headers } from "next/headers";

/** Réservé au code serveur (Node.js) : ne jamais importer depuis un composant client. */

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/** Jeton court, sans caractères ambigus, utilisable dans une URL publique. */
export function makeToken(length = 10): string {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
}

export function sha256(input: Buffer | string): string {
  return createHash("sha256").update(input).digest("hex");
}

/** URL publique de l'application (utilisée pour générer les liens individuels). */
export async function resolveBaseUrl(): Promise<string> {
  const fromEnv = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    if (host) {
      const proto = h.get("x-forwarded-proto") ?? "http";
      return `${proto}://${host}`;
    }
  } catch {
    /* hors contexte requête */
  }
  return process.env.NODE_ENV === "production"
    ? "https://vino-voeux.app"
    : "http://localhost:3000";
}
