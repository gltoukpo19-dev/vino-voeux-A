import { db } from "@/db";
import { appSettings } from "@/db/schema";
import { eq } from "drizzle-orm";
import { DEFAULT_WHATSAPP_TEMPLATE } from "@/lib/whatsapp";

export type AppSettings = {
  ministryName: string;
  ministryShortName: string;
  logoAssetId: string | null;
  logoUrl: string;
  logoData?: string | null; // Data URL base64 stockée directement dans PostgreSQL (Neon)
  logoMimeType?: string | null;
  logoUpdatedAt?: string | null;
  defaultSenderName: string;
  defaultSignature: string;
  defaultDialCode: string;
  whatsappTemplate: string;
  authorName: string;
  authorRole: string;
};

export const DEFAULT_LOGO_URL = "/branding/vino-esvi-logo.png";

export const DEFAULT_SETTINGS: AppSettings = {
  ministryName: "Ministère Vie Nouvelle Espérance Vivante",
  ministryShortName: "VINO-ESVI",
  logoAssetId: null,
  logoUrl: "/branding/vino-esvi-logo.png",
  logoData: null,
  logoMimeType: "image/png",
  logoUpdatedAt: null,
  defaultSenderName: "Guy Landry Toukpo-Berger",
  defaultSignature: "Ministère VINO-ESVI — Vie Nouvelle Espérance Vivante",
  defaultDialCode: "229",
  whatsappTemplate: DEFAULT_WHATSAPP_TEMPLATE,
  authorName: "Guy Landry Toukpo-Berger",
  authorRole: "Auteur et concepteur — Ministère VINO-ESVI",
};

export async function getSettings(): Promise<AppSettings> {
  try {
    const rows = await db
      .select()
      .from(appSettings)
      .where(eq(appSettings.key, "general"));
    const stored = rows[0]?.value as Partial<AppSettings> | undefined;

    const merged: AppSettings = { ...DEFAULT_SETTINGS, ...(stored ?? {}) };

    // Si un logo est stocké en base sous forme de data URL ou si un logoData existe,
    // on s'assure que logoUrl pointe vers la route permanente /api/branding/logo
    // pour éviter les URLs éphémères du système de fichiers qui causent des 404 au redémarrage.
    if (merged.logoData && merged.logoData.startsWith("data:")) {
      if (!merged.logoUrl || merged.logoUrl.startsWith("/api/files/")) {
        merged.logoUrl = "/api/branding/logo";
      }
    } else if (!merged.logoUrl) {
      merged.logoUrl = DEFAULT_LOGO_URL;
    }

    return merged;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getSettings();
  const next: AppSettings = { ...current, ...patch };

  // Si patch contient un logoData base64, on garantit que logoUrl est permanent
  if (patch.logoData && patch.logoData.startsWith("data:")) {
    next.logoData = patch.logoData;
    if (!patch.logoUrl || patch.logoUrl.startsWith("/api/files/")) {
      next.logoUrl = "/api/branding/logo";
    }
  }

  await db
    .insert(appSettings)
    .values({
      key: "general",
      value: next as unknown as Record<string, unknown>,
    })
    .onConflictDoUpdate({
      target: appSettings.key,
      set: {
        value: next as unknown as Record<string, unknown>,
        updatedAt: new Date(),
      },
    });

  return next;
}
