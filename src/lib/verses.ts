import { and, asc, count, eq, ilike, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { recipients, verses, type Verse } from "@/db/schema";
import { stableHash } from "@/lib/utils";
import { THEMES } from "@/lib/verse-bank";

/**
 * Versets actifs correspondant aux thèmes de la campagne (tous si aucun thème).
 * Si une traduction préférée est spécifiée (BJ, BDS, LSG...), elle est priorisée.
 * En cas de manque de versets dans cette traduction, le système complète intelligemment.
 */
export async function candidateVerses(
  themes: string[],
  preferredTranslation?: string | null,
): Promise<Verse[]> {
  const cleanThemes = themes.filter((t) => THEMES.some((th) => th.id === t));
  const baseConditions = [eq(verses.active, true)];
  if (cleanThemes.length) {
    baseConditions.push(inArray(verses.theme, cleanThemes));
  }

  // Si une traduction spécifique est souhaitée (ex. "Bible de Jérusalem", "Bible du Semeur", "Louis Segond")
  if (
    preferredTranslation &&
    preferredTranslation !== "all" &&
    preferredTranslation.trim() &&
    !preferredTranslation.toLowerCase().includes("toutes")
  ) {
    const key = preferredTranslation.trim();
    const rowsMatching = await db
      .select()
      .from(verses)
      .where(and(...baseConditions, ilike(verses.translation, `%${key}%`)))
      .orderBy(asc(verses.theme), asc(verses.reference));
    if (rowsMatching.length) return rowsMatching;
  }

  const rows = await db
    .select()
    .from(verses)
    .where(and(...baseConditions))
    .orderBy(asc(verses.theme), asc(verses.reference));

  if (rows.length || !cleanThemes.length) return rows;
  // Repli : si les thèmes choisis ne contiennent aucun verset, on ouvre la banque entière.
  return db.select().from(verses).where(eq(verses.active, true)).orderBy(asc(verses.theme));
}

/** Versets déjà attribués dans une campagne (avec leur nombre d'utilisations). */
export async function usedVerseCounts(campaignId: string): Promise<Map<string, number>> {
  const rows = await db
    .select({ verseId: recipients.verseId, total: count() })
    .from(recipients)
    .where(eq(recipients.campaignId, campaignId))
    .groupBy(recipients.verseId);
  const map = new Map<string, number>();
  for (const row of rows) {
    if (row.verseId) map.set(row.verseId, (map.get(row.verseId) ?? 0) + Number(row.total));
  }
  return map;
}

/**
 * Algorithme de sélection automatique :
 * 1. on restreint la banque aux thèmes de la campagne (et à la traduction préférée si demandée) ;
 * 2. on privilégie les versets jamais utilisés dans la campagne (anti-répétition) ;
 * 3. le choix est déterministe (hash campagne + identifiant) donc stable :
 *    une même personne retrouve toujours le même verset à chaque consultation ;
 * 4. quand la banque est épuisée, on réutilise les versets les moins attribués.
 */
export function chooseVerse(
  candidates: Verse[],
  campaignId: string,
  recipientKey: string,
  usedCounts: Map<string, number>,
): Verse | null {
  if (!candidates.length) return null;
  const unused = candidates.filter((v) => !usedCounts.has(v.id));
  const pool = unused.length ? unused : candidates;
  const h = stableHash(`${campaignId}::${recipientKey}`);
  if (unused.length) return unused[h % unused.length];

  // Banque épuisée : on prend le verset le moins utilisé, départage par hash.
  const min = Math.min(...pool.map((v) => usedCounts.get(v.id) ?? 0));
  const leastUsed = pool.filter((v) => (usedCounts.get(v.id) ?? 0) === min);
  return leastUsed[h % leastUsed.length];
}

/** Attribution en lot : met à jour le compteur d'usage au fur et à mesure. */
export async function assignVersesForRecipients(
  campaignId: string,
  themes: string[],
  keys: Array<{ id: string; key: string }>,
  preferredTranslation?: string | null,
): Promise<Record<string, string>> {
  const candidates = await candidateVerses(themes, preferredTranslation);
  const usedCounts = await usedVerseCounts(campaignId);
  const result: Record<string, string> = {};
  for (const item of keys) {
    const verse = chooseVerse(candidates, campaignId, item.key, usedCounts);
    if (!verse) break;
    result[item.id] = verse.id;
    usedCounts.set(verse.id, (usedCounts.get(verse.id) ?? 0) + 1);
  }
  return result;
}

export async function verseStats() {
  const total = await db.select({ value: count() }).from(verses);
  const active = await db.select({ value: count() }).from(verses).where(eq(verses.active, true));
  const byTheme = await db
    .select({ theme: verses.theme, value: count() })
    .from(verses)
    .groupBy(verses.theme);
  const byTranslation = await db
    .select({ translation: verses.translation, value: count() })
    .from(verses)
    .groupBy(verses.translation);
  return {
    total: Number(total[0]?.value ?? 0),
    active: Number(active[0]?.value ?? 0),
    byTheme,
    byTranslation,
  };
}

export async function reassignAllVerses(
  campaignId: string,
  themes: string[],
  preferredTranslation?: string | null,
): Promise<number> {
  const rows = await db
    .select({ id: recipients.id, internalCode: recipients.internalCode, token: recipients.token })
    .from(recipients)
    .where(eq(recipients.campaignId, campaignId))
    .orderBy(asc(recipients.createdAt));
  const keys = rows.map((r) => ({ id: r.id, key: r.internalCode || r.token }));
  const mapping = await assignVersesForRecipients(campaignId, themes, keys, preferredTranslation);
  await Promise.all(
    Object.entries(mapping).map(([id, verseId]) =>
      db.update(recipients).set({ verseId, updatedAt: new Date() }).where(eq(recipients.id, id)),
    ),
  );
  return Object.keys(mapping).length;
}

export { sql };
