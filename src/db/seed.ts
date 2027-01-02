import { existsSync, readFileSync } from "fs";
import path from "path";
import { count, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  appSettings,
  campaigns,
  mediaAssets,
  recipientViews,
  recipients,
  users,
  verses,
} from "@/db/schema";
import { hashPassword } from "@/lib/auth";
import {
  buildStorageKey,
  ensureUploadDir,
  persistBuffer,
  readStorageFile,
  type MediaKind,
} from "@/lib/media";
import { DEFAULT_LICENSE, DEFAULT_TRANSLATION, VERSE_SEED } from "@/lib/verse-bank";
import { DEFAULT_SETTINGS, saveSettings } from "@/lib/settings";
import { normalizeWhatsapp } from "@/lib/utils";
import { makeToken, sha256 } from "@/lib/server-utils";

let running: Promise<void> | null = null;

/** Initialisation idempotente : compte admin, banque de versets, démo. */
export function ensureSeed(): Promise<void> {
  if (!running) {
    running = seed().catch((error) => {
      running = null;
      console.error("[seed] échec de l'initialisation :", error);
    });
  }
  return running;
}

async function isEmpty(table: typeof verses | typeof users | typeof campaigns | typeof mediaAssets) {
  const rows = await db.select({ value: count() }).from(table);
  return Number(rows[0]?.value ?? 0) === 0;
}

/* ------------------------------------------------------------------ */
/*  Génération d'une musique d'ambiance (WAV, domaine applicatif)      */
/* ------------------------------------------------------------------ */

function generateAmbientWav(seconds = 56): Buffer {
  const sr = 22050;
  const frames = Math.floor(sr * seconds);
  const data = new Float32Array(frames);

  // Progression douce : Ré majeur – La majeur – Si mineur – Sol majeur
  const chords: number[][] = [
    [146.83, 220.0, 293.66, 369.99], // D  A  D  F#
    [138.59, 220.0, 277.18, 329.63], // C#? -> A/C# : 138.59, 220, 277.18, 329.63
    [123.47, 185.0, 246.94, 293.66], // B  F# B  D
    [98.0, 146.83, 196.0, 293.66], // G  D  G  D
  ];
  const chordDuration = seconds / 8;

  for (let i = 0; i < frames; i += 1) {
    const t = i / sr;
    const chordIndex = Math.floor(t / chordDuration) % chords.length;
    const chord = chords[chordIndex];
    const posInChord = (t % chordDuration) / chordDuration;
    // enveloppe : attaque lente, sustain, fondu
    const attack = Math.min(1, posInChord / 0.25);
    const release = Math.min(1, (1 - posInChord) / 0.3);
    const env = attack * release;

    let sample = 0;
    chord.forEach((freq, idx) => {
      const partial = 1 + idx * 0.0015; // léger detune pour la chaleur
      sample +=
        Math.sin(2 * Math.PI * freq * partial * t) * (0.32 / (idx + 1)) +
        Math.sin(2 * Math.PI * freq * 2 * t) * 0.05 / (idx + 1);
    });

    // Cloche haute discrète sur les temps forts
    const bellT = t % (chordDuration / 2);
    const bellEnv = Math.exp(-bellT * 2.2) * 0.09;
    sample += Math.sin(2 * Math.PI * chord[chord.length - 1] * 4 * t) * bellEnv;

    data[i] = sample * env * 0.5;
  }

  // Fondu global d'ouverture et de fin
  const fade = Math.floor(sr * 2);
  for (let i = 0; i < fade; i += 1) {
    data[i] *= i / fade;
    data[frames - 1 - i] *= i / fade;
  }

  const header = Buffer.alloc(44);
  const dataSize = frames * 2;
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(sr, 24);
  header.writeUInt32LE(sr * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(dataSize, 40);

  const pcm = Buffer.alloc(dataSize);
  for (let i = 0; i < frames; i += 1) {
    const v = Math.max(-1, Math.min(1, data[i]));
    pcm.writeInt16LE(Math.round(v * 32767), i * 2);
  }
  return Buffer.concat([header, pcm]);
}

async function storeBuffer(
  buffer: Buffer,
  kind: MediaKind,
  title: string,
  originalName: string,
  mimeType: string,
  campaignId: string | null = null,
) {
  const storageKey = buildStorageKey(kind, originalName, buffer);
  try {
    persistBuffer(buffer, storageKey);
  } catch {
    /* silencieux */
  }
  const [row] = await db
    .insert(mediaAssets)
    .values({
      kind,
      title,
      originalName,
      storageKey,
      mimeType,
      bytes: buffer.length,
      sha256: sha256(buffer),
      dataBase64: buffer.toString("base64"),
      url: `/api/files/${storageKey}`,
      status: "validated",
      controlReport: [
        "Fichier de démonstration généré par l'application",
        `Extension vérifiée : .${originalName.split(".").pop()}`,
        `Taille vérifiée : ${(buffer.length / 1024).toFixed(0)} Ko`,
        "Sauvegarde permanente dans PostgreSQL activée",
      ],
      campaignId,
    })
    .returning();
  return row;
}

async function seed() {
  ensureUploadDir();

  /* 1. Compte administrateur par défaut ------------------------------ */
  if (await isEmpty(users)) {
    const email = (process.env.ADMIN_EMAIL ?? "admin@vino-esvi.org").toLowerCase();
    const password = process.env.ADMIN_PASSWORD ?? "VINO-ESVI-2026";
    await db.insert(users).values({
      email,
      passwordHash: await hashPassword(password),
      fullName: DEFAULT_SETTINGS.defaultSenderName,
      role: "admin",
    });
    console.log(`[seed] compte administrateur créé : ${email}`);
  }

  /* 2. Banque de versets (multi-traductions : LSG, BJ, BDS, S21) --- */
  const existingVerses = await db
    .select({ reference: verses.reference, translation: verses.translation })
    .from(verses);
  const existingSet = new Set(
    existingVerses.map(
      (v) => `${v.reference.toLowerCase().trim()}::${v.translation.toLowerCase().trim()}`,
    ),
  );
  const toInsert = VERSE_SEED.filter(
    (v) =>
      !existingSet.has(
        `${v.reference.toLowerCase().trim()}::${(v.translation || DEFAULT_TRANSLATION).toLowerCase().trim()}`,
      ),
  );
  if (toInsert.length > 0) {
    for (let i = 0; i < toInsert.length; i += 50) {
      const batch = toInsert.slice(i, i + 50);
      await db.insert(verses).values(
        batch.map((v) => ({
          theme: v.theme,
          reference: v.reference,
          text: v.text,
          translation: v.translation || DEFAULT_TRANSLATION,
          license: v.license || DEFAULT_LICENSE,
        })),
      );
    }
    console.log(
      `[seed] ${toInsert.length} nouveau(x) verset(s) multi-traductions importé(s) (BJ, BDS, LSG, S21)`,
    );
  }

  const existingSettings = await db
    .select({ key: appSettings.key })
    .from(appSettings)
    .where(eq(appSettings.key, "general"))
    .limit(1);
  if (existingSettings.length === 0) {
    await saveSettings({});
  }

  // Rétrocompatibilité : peuple dataBase64 pour les anciens enregistrements
  // afin que les photos et musiques ne disparaissent jamais après un redémarrage
  try {
    const missingBase64 = await db
      .select()
      .from(mediaAssets)
      .where(isNull(mediaAssets.dataBase64));
    for (const item of missingBase64) {
      const diskBuf = readStorageFile(item.storageKey);
      if (diskBuf) {
        await db
          .update(mediaAssets)
          .set({
            dataBase64: diskBuf.toString("base64"),
            url: `/api/files/${item.storageKey}`,
          })
          .where(eq(mediaAssets.id, item.id));
      }
    }
  } catch (err) {
    console.warn("[seed] Migration dataBase64 ignorée :", err);
  }

  /* 3. Bibliothèque multimédia de démonstration ----------------------- */
  let photoAsset = null as Awaited<ReturnType<typeof storeBuffer>> | null;
  let audioAsset = null as Awaited<ReturnType<typeof storeBuffer>> | null;
  if (await isEmpty(mediaAssets)) {
    // Sur un hébergement au disque non inscriptible (Vercel), la démonstration
    // multimédia est simplement ignorée : compte admin et versets sont créés.
    try {
      const demoPhotoPath = path.join(process.cwd(), "public", "demo", "carte-etoiles.jpg");
      if (existsSync(demoPhotoPath)) {
        const buffer = readFileSync(demoPhotoPath);
        photoAsset = await storeBuffer(
          buffer,
          "image",
          "Nuit étoilée (démo)",
          "carte-etoiles.jpg",
          "image/jpeg",
        );
      }
      const wav = generateAmbientWav(56);
      audioAsset = await storeBuffer(
        wav,
        "audio",
        "Ambiance instrumentale douce (démo)",
        "ambiance-vino.wav",
        "audio/wav",
      );
    } catch (error) {
      console.warn("[seed] médias de démonstration ignorés :", (error as Error).message);
      photoAsset = null;
      audioAsset = null;
    }
  }

  /* 4. Campagne de démonstration -------------------------------------- */
  if (await isEmpty(campaigns)) {
    if (!photoAsset || !audioAsset) return;
    const year = new Date().getFullYear() + 1;
    const [campaign] = await db
      .insert(campaigns)
      .values({
        name: `Vœux de Nouvel An ${year} — VINO-ESVI`,
        year,
        senderName: DEFAULT_SETTINGS.defaultSenderName,
        signature: DEFAULT_SETTINGS.defaultSignature,
        defaultMessage:
          "Bien-aimé(e), en cette saison nouvelle, je rends grâce à Dieu pour ta vie et pour la place que tu occupes dans notre famille spirituelle. Que cette année soit pour toi un temps de visitation divine : que le Seigneur renouvelle tes forces, affermisse tes pas et fasse briller sa lumière sur ta maison. Reçois ces vœux comme un signe d'affection et de prière. Tu es précieux(se) pour Dieu, et tu l'es aussi pour nous. Avance avec confiance : ce que Dieu a commencé dans ta vie, il l'achèvera fidèlement.",
        startDate: new Date(new Date().getFullYear(), 11, 15),
        endDate: new Date(year, 0, 31, 23, 59),
        themes: ["esperance", "renouveau", "paix", "famille", "gratitude"],
        mediaMode: "photo",
        photoAssetId: photoAsset.id,
        audioAssetId: audioAsset.id,
        autoVerse: true,
        verseTranslation: `${DEFAULT_TRANSLATION} (domaine public)`,
        status: "active",
      })
      .returning();

    const demoPeople: Array<
      [string, string, string, "generated" | "prepared" | "shared" | "pending", boolean]
    > = [
      ["Ruth", "Adjovi", "2290197451203", "shared", true],
      ["Samuel", "Dossou", "2290195124478", "prepared", true],
      ["Esther", "Kpadé", "2290196337712", "shared", true],
      ["David", "Hounsou", "2290197884501", "generated", false],
      ["Grâce", "Akpovi", "2290162447789", "prepared", false],
      ["Élie", "Zannou", "2290155339900", "generated", false],
      ["Déborah", "Sossou", "2290144778855", "shared", true],
      ["Josué", "Vidégla", "2290177004411", "generated", false],
    ];

    const { candidateVerses, chooseVerse } = await import("@/lib/verses");
    const candidates = await candidateVerses(campaign.themes);
    const used = new Map<string, number>();

    for (const [index, [firstName, lastName, phone, shareStatus, viewed]] of demoPeople.entries()) {
      const whatsapp = normalizeWhatsapp(phone, "229") ?? phone;
      const token = makeToken(10);
      const internalCode = `VN-${year}-${String(index + 1).padStart(3, "0")}`;
      const verse = chooseVerse(candidates, campaign.id, internalCode, used);
      if (verse) used.set(verse.id, (used.get(verse.id) ?? 0) + 1);
      const [recipient] = await db
        .insert(recipients)
        .values({
          internalCode,
          campaignId: campaign.id,
          firstName,
          lastName,
          whatsapp,
          personalMessage:
            index === 0
              ? "Merci pour ta fidélité au sein du ministère. Que Dieu te le rende au centuple."
              : null,
          token,
          publicUrl: null,
          verseId: verse?.id ?? null,
          shareStatus,
          viewStatus: viewed ? "viewed" : "not_viewed",
          viewCount: viewed ? 2 : 0,
          firstViewedAt: viewed ? new Date(Date.now() - 86400000 * 2) : null,
          lastViewedAt: viewed ? new Date(Date.now() - 3600000 * 5) : null,
          preparedAt: shareStatus === "pending" ? null : new Date(),
          sharedAt: shareStatus === "shared" ? new Date() : null,
        })
        .returning();
      if (viewed) {
        await db.insert(recipientViews).values([
          { recipientId: recipient.id, event: "open", userAgent: "Démo VINO Vœux" },
          { recipientId: recipient.id, event: "open", userAgent: "Démo VINO Vœux" },
          { recipientId: recipient.id, event: "verse", userAgent: "Démo VINO Vœux" },
        ]);
      }
    }
    console.log("[seed] campagne de démonstration créée avec 8 destinataires");
  }
}

export async function resetDemoData(): Promise<{ deleted: number }> {
  const rows = await db.select({ id: campaigns.id }).from(campaigns);
  let deleted = 0;
  for (const row of rows) {
    const people = await db
      .select({ id: recipients.id })
      .from(recipients)
      .where(eq(recipients.campaignId, row.id));
    for (const person of people) {
      await db.delete(recipientViews).where(eq(recipientViews.recipientId, person.id));
    }
    await db.delete(recipients).where(eq(recipients.campaignId, row.id));
    await db.delete(campaigns).where(eq(campaigns.id, row.id));
    deleted += 1;
  }
  return { deleted };
}
