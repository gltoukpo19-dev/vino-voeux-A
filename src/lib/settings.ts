import { db } from "@/db";
import { appSettings } from "@/db/schema";
import { eq } from "drizzle-orm";

export type AppSettings = {
  ministryName: string;
  ministryShortName: string;
  logoAssetId: string | null;
  logoUrl: string;
  defaultSenderName: string;
  defaultSignature: string;
  defaultDialCode: string;
  whatsappTemplate: string;
  authorName: string;
  authorRole: string;
};

import { DEFAULT_WHATSAPP_TEMPLATE } from "@/lib/whatsapp";

export const DEFAULT_SETTINGS: AppSettings = {
  ministryName: "Ministère Vie Nouvelle Espérance Vivante",
  ministryShortName: "VINO-ESVI",
  logoAssetId: null,
  logoUrl: "/branding/vino-esvi-logo.jpg",
  defaultSenderName: "Guy Landry Toukpo-Berger",
  defaultSignature: "Ministère VINO-ESVI — Vie Nouvelle Espérance Vivante",
  defaultDialCode: "229",
  whatsappTemplate: DEFAULT_WHATSAPP_TEMPLATE,
  authorName: "Guy Landry Toukpo-Berger",
  authorRole: "Auteur et concepteur — Ministère VINO-ESVI",
};

export async function getSettings(): Promise<AppSettings> {
  try {
    const rows = await db.select().from(appSettings).where(eq(appSettings.key, "general"));
    const stored = rows[0]?.value as Partial<AppSettings> | undefined;
    return { ...DEFAULT_SETTINGS, ...(stored ?? {}) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getSettings();
  const next = { ...current, ...patch };
  await db
    .insert(appSettings)
    .values({ key: "general", value: next as unknown as Record<string, unknown> })
    .onConflictDoUpdate({ target: appSettings.key, set: { value: next as unknown as Record<string, unknown>, updatedAt: new Date() } });
  return next;
}
