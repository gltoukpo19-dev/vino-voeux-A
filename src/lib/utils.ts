/**
 * Utilitaires partagés client / serveur : ce module ne doit importer AUCUNE
 * dépendance Node.js afin de rester utilisable dans les composants client.
 * Les fonctions serveur (jetons, empreintes, URL publique) sont dans
 * `@/lib/server-utils`.
 */

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

/** Hash déterministe 32 bits (répartition stable des versets). */
export function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export const MAX_MESSAGE_WORDS = 300;

/** Normalise un numéro WhatsApp au format international E.164 (sans « + »). */
export function normalizeWhatsapp(raw: string, defaultDialCode = "229"): string | null {
  if (!raw) return null;
  let digits = raw.replace(/[^\d+]/g, "");
  if (digits.startsWith("00")) digits = `+${digits.slice(2)}`;
  if (digits.startsWith("+")) {
    const cleaned = digits.slice(1);
    return cleaned.length >= 8 && cleaned.length <= 15 ? cleaned : null;
  }
  const local = digits.replace(/^0+/, "");
  if (!local) return null;

  // Le numéro contient déjà l'indicatif international : ne pas le doubler.
  if (defaultDialCode && local.startsWith(defaultDialCode)) {
    const rest = local.slice(defaultDialCode.length);
    if (rest.length >= 7 && rest.length <= 12) return local;
  }
  if (local.length >= 8 && local.length <= 15) return `${defaultDialCode}${local}`;
  return null;
}

/** Rend un lien individuel absolu (les liens relatifs sont complétés). */
export function absoluteLink(publicUrl: string | null | undefined, token: string, baseUrl: string): string {
  if (publicUrl && /^https?:\/\//i.test(publicUrl)) return publicUrl;
  return `${baseUrl.replace(/\/$/, "")}/v/${token}`;
}

export function prettyPhone(e164: string): string {
  return `+${e164.replace(/\D/g, "")}`;
}

export function formatDate(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateTime(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Convertit une valeur Date/ISO en chaîne compatible avec <input type="datetime-local" />
 * en préservant scrupuleusement l'heure locale de l'appareil de l'utilisateur.
 */
export function toInputDateTime(value: Date | string | null | undefined): string {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(
    d.getMinutes(),
  )}`;
}

/**
 * Convertit la chaîne d'un champ <input type="datetime-local" /> en chaîne ISO
 * en se basant explicitement sur l'heure locale de l'utilisateur (évite la désynchronisation
 * avec le serveur Node.js / UTC).
 */
export function clientDateTimeToIso(value: string | null | undefined): string | null {
  if (!value || !value.trim()) return null;
  const trimmed = value.trim();
  // Format datetime-local classique : YYYY-MM-DDTHH:mm ou YYYY-MM-DDTHH:mm:ss
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(trimmed);
  if (!match) {
    const d = new Date(trimmed);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  const [, y, m, day, h, min, s] = match;
  // Date construite dans le fuseau local du navigateur
  const localDate = new Date(
    Number(y),
    Number(m) - 1,
    Number(day),
    Number(h),
    Number(min),
    s ? Number(s) : 0,
  );
  return Number.isNaN(localDate.getTime()) ? null : localDate.toISOString();
}

/**
 * Parse côté serveur une date reçue du client. Si une chaîne ISO complète est reçue,
 * elle est directement parsée. Si une chaîne brute datetime-local est reçue sans fuseau,
 * elle est parsée de façon robuste.
 */
export function parseInputDateTime(value: string | null | undefined): Date | null {
  if (!value || !value.trim()) return null;
  const trimmed = value.trim();
  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Récupère le nom du fuseau horaire de l'utilisateur (ex. "Africa/Porto-Novo", "Europe/Paris"). */
export function getUserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Africa/Porto-Novo";
  } catch {
    return "Africa/Porto-Novo";
  }
}

export const SHARE_STATUS_LABEL: Record<string, string> = {
  pending: "En attente",
  generated: "Lien généré",
  prepared: "Message préparé",
  shared: "Partagé par l'admin",
};

export const VIEW_STATUS_LABEL: Record<string, string> = {
  not_viewed: "Carte non consultée",
  viewed: "Carte consultée",
};

export function shareStep(status: string): number {
  return { pending: 0, generated: 1, prepared: 2, shared: 3 }[status] ?? 0;
}

export function initials(first: string, last = ""): string {
  const a = first?.trim()?.[0] ?? "";
  const b = last?.trim()?.[0] ?? "";
  return (a + b).toUpperCase() || "VN";
}

export function csvEscape(value: string | number | null | undefined): string {
  const s = String(value ?? "");
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function parseCsv(content: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  const src = content.replace(/\r\n/g, "\n").replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else inQuotes = false;
      } else cell += ch;
      continue;
    }
    if (ch === '"') inQuotes = true;
    else if (ch === ";" || ch === "," || ch === "\t") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n") {
      row.push(cell.trim());
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  row.push(cell.trim());
  if (row.some((c) => c !== "")) rows.push(row);
  return rows;
}

export async function jsonOrThrow<T>(res: Response): Promise<T> {
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `Erreur ${res.status}`);
  return data;
}
