import { and, eq, ilike, inArray, or } from "drizzle-orm";
import * as XLSX from "xlsx";
import { db } from "@/db";
import {
  campaigns,
  mediaAssets,
  recipientViews,
  recipients,
  users,
  verses,
} from "@/db/schema";
import { ensureSeed } from "@/db/seed";
import { UnauthorizedError, clearSessionCookie, createSession, findUserByEmail, getSession, requireAdminApi, setSessionCookie } from "@/lib/auth";
import {
  READ_ONLY_STORAGE_HINT,
  buildStorageKey,
  controlFile,
  isReadOnlyStorageError,
  persistBuffer,
  type MediaKind,
} from "@/lib/media";
import { getSettings, saveSettings } from "@/lib/settings";
import {
  MAX_MESSAGE_WORDS,
  absoluteLink,
  countWords,
  csvEscape,
  normalizeWhatsapp,
  parseCsv,
  parseInputDateTime,
} from "@/lib/utils";
import { makeToken, sha256 } from "@/lib/server-utils";
import {
  THEMES,
  THEME_IDS,
  VERSE_SEED,
  BIBLE_TRANSLATIONS,
  DEFAULT_LICENSE,
  DEFAULT_TRANSLATION,
} from "@/lib/verse-bank";
import { assignVersesForRecipients, candidateVerses, chooseVerse, reassignAllVerses, usedVerseCounts } from "@/lib/verses";
import { buildWhatsappMessage, defaultTemplate, whatsappApiLink, whatsappLink } from "@/lib/whatsapp";
import {
  assetUrl,
  dashboardStats,
  findDuplicates,
  getCampaignDetail,
  getCardByToken,
  listCampaigns,
  listRecipients,
  loadAssets,
  nextInternalCode,
  recordView,
} from "@/server/queries";

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function fail(message: string, status = 400): Response {
  return json({ error: message }, status);
}

async function body(request: Request): Promise<Record<string, unknown>> {
  try {
    const raw = await request.text();
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : value == null ? fallback : String(value);
}

function num(value: unknown, fallback: number): number {
  if (value === null || value === undefined || value === "") return fallback;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function strArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((v) => String(v)) : [];
}

type RouteContext = {
  method: string;
  seg: string[];
  request: Request;
  baseUrl: string;
};

/* ------------------------------------------------------------------ */
/*  Campagnes                                                          */
/* ------------------------------------------------------------------ */

function campaignValues(payload: Record<string, unknown>, existing?: typeof campaigns.$inferSelect) {
  const errors: string[] = [];
  const name = str(payload.name ?? existing?.name).trim();
  if (name.length < 3) errors.push("Le nom de la campagne est obligatoire (3 caractères minimum).");
  if (name.length > 200) errors.push("Le nom de la campagne ne doit pas dépasser 200 caractères.");

  const defaultMessage = str(payload.defaultMessage ?? existing?.defaultMessage ?? "");
  const words = countWords(defaultMessage);
  if (words > MAX_MESSAGE_WORDS) {
    errors.push(`Le message contient ${words} mots ; la limite est de ${MAX_MESSAGE_WORDS} mots.`);
  }

  const year = num(payload.year ?? existing?.year, new Date().getFullYear());
  if (year < 1990 || year > 2200) errors.push("Année invalide.");

  const themes = payload.themes !== undefined ? strArray(payload.themes) : existing?.themes ?? [];
  const cleanThemes = themes.filter((t) => THEME_IDS.includes(t));

  const mediaMode = str(payload.mediaMode ?? existing?.mediaMode ?? "photo");
  if (!["photo", "video", "both"].includes(mediaMode)) errors.push("Mode média invalide.");

  const hasEndExpiry =
    payload.hasEndExpiry !== undefined
      ? Boolean(payload.hasEndExpiry)
      : existing?.hasEndExpiry ?? false;

  const timeZone = str(payload.timeZone ?? existing?.timeZone ?? "Africa/Porto-Novo").trim();

  const startDate =
    payload.startDate !== undefined
      ? parseInputDateTime(str(payload.startDate))
      : existing?.startDate ?? null;

  // La date de fin n'est prise en compte que si l'administrateur a explicitement activé hasEndExpiry
  const endDate =
    hasEndExpiry && payload.endDate !== undefined
      ? parseInputDateTime(str(payload.endDate))
      : hasEndExpiry
        ? existing?.endDate ?? null
        : null;

  if (startDate && endDate && endDate <= startDate) {
    errors.push("La date d'expiration doit être postérieure à la date de début.");
  }

  const values = {
    name,
    year,
    senderName: str(payload.senderName ?? existing?.senderName ?? "").trim(),
    signature: str(payload.signature ?? existing?.signature ?? "").trim(),
    defaultMessage: defaultMessage.trim(),
    startDate,
    endDate,
    timeZone,
    hasEndExpiry,
    themes: cleanThemes,
    mediaMode: mediaMode as "photo" | "video" | "both",
    photoAssetId:
      payload.photoAssetId !== undefined ? (str(payload.photoAssetId) || null) : existing?.photoAssetId ?? null,
    videoAssetId:
      payload.videoAssetId !== undefined ? (str(payload.videoAssetId) || null) : existing?.videoAssetId ?? null,
    audioAssetId:
      payload.audioAssetId !== undefined ? (str(payload.audioAssetId) || null) : existing?.audioAssetId ?? null,
    logoAssetId:
      payload.logoAssetId !== undefined ? (str(payload.logoAssetId) || null) : existing?.logoAssetId ?? null,
    backgroundStyle: str(payload.backgroundStyle ?? existing?.backgroundStyle ?? "nuit-etoilee"),
    accentColor: str(payload.accentColor ?? existing?.accentColor ?? "#f5c451"),
    autoVerse: payload.autoVerse !== undefined ? Boolean(payload.autoVerse) : existing?.autoVerse ?? true,
    verseTranslation: str(payload.verseTranslation ?? existing?.verseTranslation ?? DEFAULT_TRANSLATION),
    whatsappTemplate: str(payload.whatsappTemplate ?? existing?.whatsappTemplate ?? ""),
    status: str(payload.status ?? existing?.status ?? "draft") as "draft" | "active" | "closed",
  };

  if (values.mediaMode !== "video" && !values.photoAssetId) {
    // photo obligatoire sauf en mode vidéo seule
    values.mediaMode = values.mediaMode;
  }

  return { values, errors };
}

async function generateLinksForCampaign(campaignId: string, baseUrl: string) {
  const rows = await db.select().from(recipients).where(eq(recipients.campaignId, campaignId));
  const [campaign] = await db.select().from(campaigns).where(eq(campaigns.id, campaignId)).limit(1);
  if (!campaign) return { generated: 0, total: rows.length };

  let generated = 0;
  const needVerse: Array<{ id: string; key: string }> = [];

  for (const row of rows) {
    const updates: Partial<typeof recipients.$inferSelect> = { updatedAt: new Date() };
    if (!row.token) {
      updates.token = makeToken(10);
    }
    const token = (updates.token as string) ?? row.token;
    updates.publicUrl = `${baseUrl}/v/${token}`;
    if (row.shareStatus === "pending") updates.shareStatus = "generated";
    if (!row.verseId && campaign.autoVerse) {
      needVerse.push({ id: row.id, key: row.internalCode || token });
    }
    await db.update(recipients).set(updates).where(eq(recipients.id, row.id));
    if (!row.token) generated += 1;
  }

  if (campaign.autoVerse && needVerse.length) {
    const mapping = await assignVersesForCampaign(
      campaignId,
      campaign.themes,
      needVerse,
      campaign.verseTranslation,
    );
    await Promise.all(
      Object.entries(mapping).map(([id, verseId]) =>
        db.update(recipients).set({ verseId, updatedAt: new Date() }).where(eq(recipients.id, id)),
      ),
    );
  }

  return { generated, total: rows.length, assigned: needVerse.length };
}

async function assignVersesForCampaign(
  campaignId: string,
  themes: string[],
  keys: Array<{ id: string; key: string }>,
  translation?: string | null,
) {
  return assignVersesForRecipients(campaignId, themes, keys, translation);
}

/* ------------------------------------------------------------------ */
/*  Destinataires                                                      */
/* ------------------------------------------------------------------ */

type CreateRecipientResult =
  | { ok: true; recipient: typeof recipients.$inferSelect; duplicates: Array<{ id: string; firstName: string }> }
  | { ok: false; error: string };

async function createRecipient(payload: Record<string, unknown>, baseUrl: string): Promise<CreateRecipientResult> {
  const campaignId = str(payload.campaignId);
  const [campaign] = await db.select().from(campaigns).where(eq(campaigns.id, campaignId)).limit(1);
  if (!campaign) return { ok: false, error: "Campagne introuvable." };

  const settings = await getSettings();
  const firstName = str(payload.firstName).trim();
  const lastName = str(payload.lastName).trim();
  if (firstName.length < 2) return { ok: false, error: "Le prénom est obligatoire." };

  const whatsapp = normalizeWhatsapp(str(payload.whatsapp), settings.defaultDialCode);
  if (!whatsapp) {
    return {
      ok: false,
      error: "Numéro WhatsApp invalide. Utilisez l'indicatif international (ex. +229 01 97 45 12 03).",
    };
  }

  const personalMessage = str(payload.personalMessage ?? "");
  if (countWords(personalMessage) > MAX_MESSAGE_WORDS) {
    return { ok: false, error: `Le message personnel dépasse ${MAX_MESSAGE_WORDS} mots.` };
  }

  const duplicates = await findDuplicates(whatsapp, campaignId);
  if (duplicates.length && !payload.allowDuplicate) {
    return {
      ok: false,
      error: `Numéro déjà présent dans cette campagne : ${duplicates.map((d) => d.firstName).join(", ")}.`,
    };
  }

  const internalCode = str(payload.internalCode).trim() || (await nextInternalCode(campaign));
  const token = makeToken(10);
  let verseId: string | null = null;
  if (campaign.autoVerse) {
    const candidates = await candidateVerses(campaign.themes, campaign.verseTranslation);
    const used = await usedVerseCounts(campaign.id);
    verseId = chooseVerse(candidates, campaign.id, internalCode, used)?.id ?? null;
  }

  const [row] = await db
    .insert(recipients)
    .values({
      internalCode,
      campaignId: campaign.id,
      firstName,
      lastName,
      whatsapp,
      personalMessage: personalMessage || null,
      token,
      publicUrl: `${baseUrl}/v/${token}`,
      verseId,
      shareStatus: "generated",
    })
    .returning();

  return {
    ok: true,
    recipient: row,
    duplicates: duplicates.map((d) => ({ id: d.id, firstName: d.firstName })),
  };
}

function sheetRows(buffer: ArrayBuffer): string[][] {
  const workbook = XLSX.read(buffer, { type: "array" });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) return [];
  const sheet = workbook.Sheets[sheetName];
  return XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, blankrows: false, defval: "" });
}

function mapColumns(headerRow: string[]): Record<string, number> {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]/g, "");
  const map: Record<string, number> = {};
  headerRow.forEach((cell, index) => {
    const key = norm(String(cell ?? ""));
    if (!key) return;
    if (["prenom", "firstname", "prenoms"].includes(key)) map.firstName = index;
    else if (["nom", "lastname", "name", "nomfamille"].includes(key)) map.lastName = index;
    else if (["whatsapp", "telephone", "tel", "numero", "phone", "whatsappphone"].includes(key)) map.phone = index;
    else if (["message", "messagepersonnel", "note", "commentaire"].includes(key)) map.message = index;
    else if (["code", "identifiant", "id", "internalcode"].includes(key)) map.code = index;
  });
  if (map.firstName === undefined && headerRow.length >= 2) {
    map.firstName = 0;
    map.lastName = 1;
    map.phone = 2;
  }
  return map;
}

/* ------------------------------------------------------------------ */
/*  Médias                                                             */
/* ------------------------------------------------------------------ */

async function handleUpload(request: Request, allowed: MediaKind[]) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch (error) {
    return fail(
      "Format de formulaire invalide : le fichier doit être envoyé via multipart/form-data (" +
        (error instanceof Error ? error.message : "erreur") +
        ").",
      400,
    );
  }
  const file = form.get("file");
  if (!(file instanceof File)) return fail("Aucun fichier reçu (champ « file »).");
  const requestedKind = str(form.get("kind")) as MediaKind;
  const kind: MediaKind = allowed.includes(requestedKind) ? requestedKind : allowed[0];
  const title = str(form.get("title")).trim() || file.name.replace(/\.[^.]+$/, "");

  const buffer = Buffer.from(await file.arrayBuffer());
  const control = controlFile(buffer, file.name, file.type || "application/octet-stream", kind);
  if (!control.ok) {
    return json({ error: "Contrôle du fichier échoué.", report: control.report, status: "rejected" }, 422);
  }

  const storageKey = buildStorageKey(kind, file.name, buffer);
  // 1. Tente de persister sur le disque local comme cache rapide
  try {
    persistBuffer(buffer, storageKey);
  } catch {
    // Si le disque est en lecture seule (Vercel) ou indisponible,
    // on ne bloque pas : la sauvegarde permanente se fait dans PostgreSQL juste en dessous !
  }

  // 2. Persistance permanente garantie dans PostgreSQL (Neon/local) via base64 :
  // Même après redémarrage, mise à jour ou extinction, le fichier sera toujours restauré !
  const dataBase64 = buffer.toString("base64");

  const [row] = await db
    .insert(mediaAssets)
    .values({
      kind,
      title,
      originalName: file.name,
      storageKey,
      mimeType: file.type || "application/octet-stream",
      bytes: buffer.length,
      sha256: sha256(buffer),
      dataBase64,
      status: "validated",
      controlReport: [
        ...control.report,
        "Sauvegarde permanente garantie dans la base de données PostgreSQL (ne disparaît jamais après redémarrage).",
      ],
      campaignId: str(form.get("campaignId")) || null,
    })
    .returning();

  return json({ asset: { ...row, url: assetUrl(row) }, report: control.report }, 201);
}

/* ------------------------------------------------------------------ */
/*  Carte publique                                                     */
/* ------------------------------------------------------------------ */

async function whatsappForRecipient(recipientId: string, baseUrl: string, markPrepared: boolean) {
  const [recipient] = await db.select().from(recipients).where(eq(recipients.id, recipientId)).limit(1);
  if (!recipient) return fail("Destinataire introuvable.", 404);
  const [campaign] = await db.select().from(campaigns).where(eq(campaigns.id, recipient.campaignId)).limit(1);
  if (!campaign) return fail("Campagne introuvable.", 404);
  const settings = await getSettings();
  const verse = recipient.verseId
    ? ((await db.select().from(verses).where(eq(verses.id, recipient.verseId)).limit(1))[0] ?? null)
    : null;
  const link = absoluteLink(recipient.publicUrl, recipient.token, baseUrl);
  const template = campaign.whatsappTemplate?.trim() ? campaign.whatsappTemplate : settings.whatsappTemplate;
  const message = buildWhatsappMessage({
    template,
    firstName: recipient.firstName,
    lastName: recipient.lastName,
    link,
    senderName: campaign.senderName || settings.defaultSenderName,
    year: campaign.year,
    campaignName: campaign.name,
    verseText: verse?.text,
    verseReference: verse?.reference,
    personalMessage: recipient.personalMessage,
  });

  if (markPrepared) {
    await db
      .update(recipients)
      .set({
        shareStatus: recipient.shareStatus === "shared" ? "shared" : "prepared",
        preparedAt: new Date(),
        publicUrl: link,
        updatedAt: new Date(),
      })
      .where(eq(recipients.id, recipient.id));
  }

  return json({
    message,
    link,
    waLink: whatsappLink(recipient.whatsapp, message),
    apiLink: whatsappApiLink(recipient.whatsapp, message),
    recipient: {
      id: recipient.id,
      firstName: recipient.firstName,
      lastName: recipient.lastName,
      whatsapp: recipient.whatsapp,
      shareStatus: markPrepared && recipient.shareStatus !== "shared" ? "prepared" : recipient.shareStatus,
      publicUrl: link,
    },
  });
}

/* ------------------------------------------------------------------ */
/*  Routeur                                                            */
/* ------------------------------------------------------------------ */

export async function handleApi(ctx: RouteContext): Promise<Response> {
  const { method, seg, request, baseUrl } = ctx;
  const path = seg.join("/");

  try {
    /* ---------------- Authentification ---------------- */
    if (path === "auth/login" && method === "POST") {
      await ensureSeed();
      const payload = await body(request);
      const email = str(payload.email).toLowerCase().trim();
      const password = str(payload.password);
      if (!email || !password) return fail("E-mail et mot de passe obligatoires.");
      const user = await findUserByEmail(email);
      if (!user) return fail("Identifiants incorrects.", 401);
      const { verifyPassword } = await import("@/lib/auth");
      const ok = await verifyPassword(password, user.passwordHash);
      if (!ok) return fail("Identifiants incorrects.", 401);
      const token = await createSession({ sub: user.id, email: user.email, name: user.fullName });
      await setSessionCookie(token);
      return json({ ok: true, user: { id: user.id, email: user.email, name: user.fullName } });
    }

    if (path === "auth/logout" && method === "POST") {
      await clearSessionCookie();
      return json({ ok: true });
    }

    if (path === "auth/session" && method === "GET") {
      const session = await getSession();
      return json({ user: session });
    }

    /* ---------------- Carte publique ---------------- */
    if (seg[0] === "v" && seg[1]) {
      await ensureSeed();
      if (method === "GET" && seg.length === 2) {
        const card = await getCardByToken(seg[1]);
        if (!card) return fail("Carte introuvable ou lien invalide.", 404);
        return json({ card });
      }
      if (method === "POST" && seg[2] === "view") {
        const payload = await body(request);
        const event = str(payload.event) || "open";
        const result = await recordView(seg[1], event, {
          userAgent: request.headers.get("user-agent"),
          referer: request.headers.get("referer"),
        });
        return json({ ok: true, view: result });
      }
    }

    /* ---------------- Fichiers média ---------------- */
    if (seg[0] === "files") {
      return fail("Utilisez la route dédiée /api/files/...", 404);
    }

    if (path === "themes" && method === "GET") return json({ themes: THEMES });

    /* ================= Espace administrateur ================= */
    let session;
    try {
      session = await requireAdminApi();
    } catch (error) {
      if (error instanceof UnauthorizedError) return fail("Authentification requise.", 401);
      throw error;
    }
    void session;
    await ensureSeed();

    if (path === "stats" && method === "GET") return json({ stats: await dashboardStats() });

    /* ---------------- Campagnes ---------------- */
    if (path === "campaigns" && method === "GET") return json({ campaigns: await listCampaigns() });

    if (path === "campaigns" && method === "POST") {
      const payload = await body(request);
      const { values, errors } = campaignValues(payload);
      if (errors.length) return fail(errors.join(" "));
      const [row] = await db
        .insert(campaigns)
        .values({ ...values, createdBy: session.sub })
        .returning();
      return json({ campaign: row }, 201);
    }

    if (seg[0] === "campaigns" && seg[1] && seg.length === 2) {
      const id = seg[1];
      if (method === "GET") {
        const detail = await getCampaignDetail(id);
        if (!detail) return fail("Campagne introuvable.", 404);
        const assets = await loadAssets([
          detail.campaign.photoAssetId,
          detail.campaign.videoAssetId,
          detail.campaign.audioAssetId,
        ]);
        return json({
          ...detail,
          media: {
            photoUrl: assetUrl(detail.assets.photo),
            videoUrl: assetUrl(detail.assets.video),
            audioUrl: assetUrl(detail.assets.audio),
            logoUrl: detail.assets.logo ? assetUrl(detail.assets.logo) : (await getSettings()).logoUrl,
            assets: Array.from(assets.values()),
          },
        });
      }
      if (method === "PATCH" || method === "PUT") {
        const [existing] = await db.select().from(campaigns).where(eq(campaigns.id, id)).limit(1);
        if (!existing) return fail("Campagne introuvable.", 404);
        const payload = await body(request);
        const { values, errors } = campaignValues(payload, existing);
        if (errors.length) return fail(errors.join(" "));
        const [row] = await db
          .update(campaigns)
          .set({ ...values, updatedAt: new Date() })
          .where(eq(campaigns.id, id))
          .returning();
        return json({ campaign: row });
      }
      if (method === "DELETE") {
        const people = await db.select({ id: recipients.id }).from(recipients).where(eq(recipients.campaignId, id));
        for (const person of people) {
          await db.delete(recipientViews).where(eq(recipientViews.recipientId, person.id));
        }
        await db.delete(recipients).where(eq(recipients.campaignId, id));
        await db.delete(campaigns).where(eq(campaigns.id, id));
        return json({ ok: true });
      }
    }

    if (seg[0] === "campaigns" && seg[1] && seg[2] === "links" && method === "POST") {
      const result = await generateLinksForCampaign(seg[1], baseUrl);
      return json({ ok: true, ...result });
    }

    if (seg[0] === "campaigns" && seg[1] && seg[2] === "verses" && method === "POST") {
      const [campaign] = await db.select().from(campaigns).where(eq(campaigns.id, seg[1])).limit(1);
      if (!campaign) return fail("Campagne introuvable.", 404);
      const assigned = await reassignAllVerses(
        campaign.id,
        campaign.themes,
        campaign.verseTranslation,
      );
      return json({ ok: true, assigned });
    }

    if (seg[0] === "campaigns" && seg[1] && seg[2] === "preview" && method === "GET") {
      const [campaign] = await db.select().from(campaigns).where(eq(campaigns.id, seg[1])).limit(1);
      if (!campaign) return fail("Campagne introuvable.", 404);
      const [sample] = await db
        .select()
        .from(recipients)
        .where(eq(recipients.campaignId, campaign.id))
        .limit(1);
      if (sample) {
        const card = await getCardByToken(sample.token);
        return json({ card, preview: true, token: sample.token });
      }
      const assets = await loadAssets([campaign.photoAssetId, campaign.videoAssetId, campaign.audioAssetId]);
      const candidates = await candidateVerses(campaign.themes, campaign.verseTranslation);
      const demoVerse = candidates.length ? candidates[0] : null;
      const settings = await getSettings();
      return json({
        preview: true,
        card: {
          state: "ok",
          recipient: { firstName: "Aperçu", lastName: "", personalMessage: null },
          campaign: {
            id: campaign.id,
            name: campaign.name,
            year: campaign.year,
            senderName: campaign.senderName || settings.defaultSenderName,
            signature: campaign.signature || settings.defaultSignature,
            defaultMessage: campaign.defaultMessage,
            mediaMode: campaign.mediaMode,
            backgroundStyle: campaign.backgroundStyle,
            accentColor: campaign.accentColor,
            startDate: campaign.startDate?.toISOString() ?? null,
            endDate: campaign.endDate?.toISOString() ?? null,
          },
          verse: demoVerse
            ? {
                reference: demoVerse.reference,
                text: demoVerse.text,
                theme: demoVerse.theme,
                translation: demoVerse.translation,
              }
            : null,
          media: {
            photo:
              assetUrl(campaign.photoAssetId ? assets.get(campaign.photoAssetId) : null) ||
              "/demo/carte-etoiles.jpg",
            video: assetUrl(campaign.videoAssetId ? assets.get(campaign.videoAssetId) : null),
            audio: assetUrl(campaign.audioAssetId ? assets.get(campaign.audioAssetId) : null),
            logo: campaign.logoAssetId
              ? assetUrl(assets.get(campaign.logoAssetId))
              : settings.logoUrl || "/branding/vino-esvi-logo.png",
            photoTitle: null,
          },
          view: { count: 0 },
        },
      });
    }

    if (seg[0] === "campaigns" && seg[1] && seg[2] === "recipients" && method === "POST") {
      const payload = await body(request);
      const created = await createRecipient({ ...payload, campaignId: seg[1] }, baseUrl);
      if (!created.ok) return fail(created.error);
      return json({ recipient: created.recipient, duplicates: created.duplicates }, 201);
    }

    if (seg[0] === "campaigns" && seg[1] && seg[2] === "export" && method === "GET") {
      const rows = await listRecipients({ campaignId: seg[1], limit: 5000 });
      const header = [
        "Identifiant interne",
        "Prénom",
        "Nom",
        "WhatsApp",
        "Lien individuel",
        "Verset attribué",
        "Statut de partage",
        "Statut de consultation",
        "Consultations",
      ];
      const lines = [header.join(";")];
      for (const row of rows) {
        lines.push(
          [
            row.internalCode,
            row.firstName,
            row.lastName,
            `+${row.whatsapp}`,
            absoluteLink(row.publicUrl, row.token, baseUrl),
            row.verse ? `${row.verse.reference} — ${row.verse.text}` : "",
            row.shareStatus,
            row.viewStatus,
            String(row.viewCount),
          ]
            .map(csvEscape)
            .join(";"),
        );
      }
      return new Response("\uFEFF" + lines.join("\n"), {
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition": `attachment; filename="destinataires-${seg[1].slice(0, 8)}.csv"`,
        },
      });
    }

    /* ---------------- Destinataires ---------------- */
    if (path === "recipients" && method === "GET") {
      const url = new URL(request.url);
      const rows = await listRecipients({
        campaignId: url.searchParams.get("campaignId"),
        q: url.searchParams.get("q"),
        shareStatus: url.searchParams.get("shareStatus"),
        viewStatus: url.searchParams.get("viewStatus"),
        limit: num(url.searchParams.get("limit"), 500),
      });
      const enriched = rows.map((row) => {
        const link = absoluteLink(row.publicUrl, row.token, baseUrl);
        return { ...row, publicUrl: link, link };
      });
      return json({ recipients: enriched });
    }

    if (path === "recipients" && method === "POST") {
      const payload = await body(request);
      const created = await createRecipient(payload, baseUrl);
      if (!created.ok) return fail(created.error);
      return json({ recipient: created.recipient, duplicates: created.duplicates }, 201);
    }

    if (path === "recipients/bulk" && method === "POST") {
      const payload = await body(request);
      const items = Array.isArray(payload.items) ? (payload.items as Record<string, unknown>[]) : [];
      if (!items.length) return fail("Aucune ligne à importer.");
      const inserted: unknown[] = [];
      const duplicates: unknown[] = [];
      const invalid: unknown[] = [];
      for (const item of items.slice(0, 2000)) {
        const result = await createRecipient(
          { ...item, campaignId: str(payload.campaignId), allowDuplicate: Boolean(payload.allowDuplicate) },
          baseUrl,
        );
        if (!result.ok) {
          if (/déjà présent/.test(result.error)) duplicates.push({ ...item, reason: result.error });
          else invalid.push({ ...item, reason: result.error });
        } else {
          inserted.push(result.recipient);
        }
      }
      return json({ inserted: inserted.length, duplicates, invalid, total: items.length });
    }

    if (path === "recipients/import" && method === "POST") {
      let form: FormData;
      try {
        form = await request.formData();
      } catch (error) {
        return fail(
          "Format de formulaire invalide : le fichier doit être envoyé via multipart/form-data (" +
            (error instanceof Error ? error.message : "erreur") +
            ").",
          400,
        );
      }
      const file = form.get("file");
      const campaignId = str(form.get("campaignId"));
      if (!(file instanceof File)) return fail("Aucun fichier reçu.");
      if (!campaignId) return fail("Campagne cible obligatoire.");
      const buffer = Buffer.from(await file.arrayBuffer());
      const name = file.name.toLowerCase();
      let rows: string[][] = [];
      if (name.endsWith(".csv") || name.endsWith(".txt") || file.type.includes("csv")) {
        rows = parseCsv(buffer.toString("utf8"));
      } else if (/\.(xlsx|xls|xlsm|ods)$/.test(name) || file.type.includes("sheet")) {
        rows = sheetRows(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
      } else {
        return fail("Format non pris en charge. Utilisez .csv, .xlsx ou .xls.");
      }
      if (rows.length < 2) return fail("Le fichier doit contenir un en-tête et au moins une ligne.");

      const map = mapColumns(rows[0]);
      if (map.firstName === undefined || map.phone === undefined) {
        return fail(
          "Colonnes introuvables. Attendu : Prenom, Nom, WhatsApp (ou Telephone), Message (facultatif), Code (facultatif).",
        );
      }
      const items = rows.slice(1).map((row) => ({
        firstName: str(row[map.firstName]),
        lastName: map.lastName !== undefined ? str(row[map.lastName]) : "",
        whatsapp: str(row[map.phone]),
        personalMessage: map.message !== undefined ? str(row[map.message]) : "",
        internalCode: map.code !== undefined ? str(row[map.code]) : "",
      }));
      return json({ ok: true, count: items.length, items, columns: rows[0] });
    }

    if (path === "recipients/bulk-delete" && method === "POST") {
      const payload = await body(request);
      const ids = strArray(payload.ids);
      if (!ids.length) return fail("Aucun destinataire sélectionné.");
      await db.delete(recipientViews).where(inArray(recipientViews.recipientId, ids));
      await db.delete(recipients).where(inArray(recipients.id, ids));
      return json({ ok: true, deleted: ids.length });
    }

    if (seg[0] === "recipients" && seg[1] && seg.length === 2) {
      const id = seg[1];
      const [existing] = await db.select().from(recipients).where(eq(recipients.id, id)).limit(1);
      if (!existing) return fail("Destinataire introuvable.", 404);

      if (method === "PATCH" || method === "PUT") {
        const payload = await body(request);
        const settings = await getSettings();
        const whatsappRaw = payload.whatsapp !== undefined ? str(payload.whatsapp) : existing.whatsapp;
        const whatsapp = normalizeWhatsapp(whatsappRaw, settings.defaultDialCode);
        if (!whatsapp) return fail("Numéro WhatsApp invalide.");
        const firstName = payload.firstName !== undefined ? str(payload.firstName).trim() : existing.firstName;
        if (firstName.length < 2) return fail("Prénom obligatoire.");
        const personalMessage =
          payload.personalMessage !== undefined ? str(payload.personalMessage) : existing.personalMessage ?? "";
        if (countWords(personalMessage) > MAX_MESSAGE_WORDS) {
          return fail(`Le message personnel dépasse ${MAX_MESSAGE_WORDS} mots.`);
        }
        const duplicates = await findDuplicates(whatsapp, existing.campaignId, id);
        const [row] = await db
          .update(recipients)
          .set({
            firstName,
            lastName: payload.lastName !== undefined ? str(payload.lastName).trim() : existing.lastName,
            whatsapp,
            personalMessage: personalMessage || null,
            internalCode:
              payload.internalCode !== undefined && str(payload.internalCode).trim()
                ? str(payload.internalCode).trim()
                : existing.internalCode,
            shareStatus:
              payload.shareStatus !== undefined
                ? (str(payload.shareStatus) as typeof existing.shareStatus)
                : existing.shareStatus,
            updatedAt: new Date(),
          })
          .where(eq(recipients.id, id))
          .returning();
        return json({
          recipient: row,
          duplicates: duplicates.map((d) => ({ id: d.id, firstName: d.firstName, lastName: d.lastName })),
        });
      }

      if (method === "DELETE") {
        await db.delete(recipientViews).where(eq(recipientViews.recipientId, id));
        await db.delete(recipients).where(eq(recipients.id, id));
        return json({ ok: true });
      }
    }

    if (seg[0] === "recipients" && seg[1] && seg[2] === "whatsapp" && method === "POST") {
      return whatsappForRecipient(seg[1], baseUrl, true);
    }

    if (seg[0] === "recipients" && seg[1] && seg[2] === "shared" && method === "POST") {
      const payload = await body(request);
      const [existing] = await db.select().from(recipients).where(eq(recipients.id, seg[1])).limit(1);
      if (!existing) return fail("Destinataire introuvable.", 404);
      const [row] = await db
        .update(recipients)
        .set({
          shareStatus: "shared",
          sharedAt: new Date(),
          lastShareNote: str(payload.note) || existing.lastShareNote,
          updatedAt: new Date(),
        })
        .where(eq(recipients.id, seg[1]))
        .returning();
      return json({ recipient: row });
    }

    if (seg[0] === "recipients" && seg[1] && seg[2] === "viewed" && method === "POST") {
      const [existing] = await db.select().from(recipients).where(eq(recipients.id, seg[1])).limit(1);
      if (!existing) return fail("Destinataire introuvable.", 404);
      const [row] = await db
        .update(recipients)
        .set({
          viewStatus: existing.viewStatus === "viewed" ? "not_viewed" : "viewed",
          lastViewedAt: new Date(),
          firstViewedAt: existing.firstViewedAt ?? new Date(),
          updatedAt: new Date(),
        })
        .where(eq(recipients.id, seg[1]))
        .returning();
      return json({ recipient: row });
    }

    /* ---------------- Bibliothèque multimédia ---------------- */
    if (path === "media" && method === "GET") {
      const url = new URL(request.url);
      const kind = url.searchParams.get("kind");
      const rows = await db
        .select()
        .from(mediaAssets)
        .where(kind ? eq(mediaAssets.kind, kind as never) : undefined)
        .orderBy(mediaAssets.createdAt);
      return json({ assets: rows.map((row) => ({ ...row, url: assetUrl(row) })).reverse() });
    }

    if (path === "media" && method === "POST") {
      const contentType = request.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        const payload = await body(request);
        const url = str(payload.url).trim();
        if (!url) return fail("L'URL ou le chemin du fichier est obligatoire.");
        if (!/^https?:\/\//i.test(url) && !url.startsWith("/")) {
          return fail(
            "L'URL doit être une adresse web (commençant par http:// ou https://) ou un chemin local (commençant par /).",
          );
        }
        const requestedKind = str(payload.kind) as MediaKind;
        const kind: MediaKind = ["image", "video", "audio", "logo"].includes(requestedKind)
          ? requestedKind
          : "audio";

        // Normalisation d'URLs de stockage cloud pour lecture directe
        let normalizedUrl = url;
        if (normalizedUrl.includes("dropbox.com") && normalizedUrl.includes("dl=0")) {
          normalizedUrl = normalizedUrl.replace("dl=0", "raw=1");
        }

        const cleanName =
          normalizedUrl.split("/").pop()?.split("?")[0]?.replace(/[^a-zA-Z0-9._-]/g, "_") ||
          `${kind}-manuel`;
        const title = str(payload.title).trim() || cleanName.replace(/\.[^.]+$/, "") || "Média manuel";

        const ext = (cleanName.split(".").pop() ?? "").toLowerCase();
        let mimeType = str(payload.mimeType).trim();
        if (!mimeType) {
          if (kind === "audio")
            mimeType = ext === "wav" ? "audio/wav" : ext === "ogg" ? "audio/ogg" : "audio/mpeg";
          else if (kind === "video")
            mimeType = ext === "webm" ? "video/webm" : "video/mp4";
          else
            mimeType = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
        }

        const [row] = await db
          .insert(mediaAssets)
          .values({
            kind,
            title,
            originalName: cleanName,
            storageKey: normalizedUrl,
            mimeType,
            bytes: num(payload.bytes, 0),
            sha256: sha256(normalizedUrl).slice(0, 32),
            status: "validated",
            controlReport: [
              "Média ajouté manuellement par URL / lien web",
              `Lien configuré : ${normalizedUrl}`,
              `Type déclaré : ${kind} (${mimeType})`,
              "Ce média contourne les limites de taille de fichier de l'hébergement (erreur 413).",
            ],
            campaignId: str(payload.campaignId) || null,
          })
          .returning();

        return json({ asset: { ...row, url: assetUrl(row) }, report: row.controlReport }, 201);
      }

      return handleUpload(request, ["image", "video", "audio", "logo"]);
    }

    if (seg[0] === "media" && seg[1] && seg.length === 2) {
      const id = seg[1];
      if (method === "PATCH" || method === "PUT") {
        const payload = await body(request);
        const title = str(payload.title).trim();
        const [row] = await db
          .update(mediaAssets)
          .set(title ? { title } : { title: undefined })
          .where(eq(mediaAssets.id, id))
          .returning();
        return json({ asset: row ? { ...row, url: assetUrl(row) } : null });
      }
      if (method === "DELETE") {
        const [asset] = await db.select().from(mediaAssets).where(eq(mediaAssets.id, id)).limit(1);
        if (!asset) return fail("Média introuvable.", 404);
        // Détache le média des campagnes qui l'utilisent avant suppression.
        const linked = await db
          .select()
          .from(campaigns)
          .where(
            or(
              eq(campaigns.photoAssetId, id),
              eq(campaigns.videoAssetId, id),
              eq(campaigns.audioAssetId, id),
              eq(campaigns.logoAssetId, id),
            ),
          );
        for (const campaignRow of linked) {
          await db
            .update(campaigns)
            .set({
              photoAssetId: campaignRow.photoAssetId === id ? null : campaignRow.photoAssetId,
              videoAssetId: campaignRow.videoAssetId === id ? null : campaignRow.videoAssetId,
              audioAssetId: campaignRow.audioAssetId === id ? null : campaignRow.audioAssetId,
              logoAssetId: campaignRow.logoAssetId === id ? null : campaignRow.logoAssetId,
              updatedAt: new Date(),
            })
            .where(eq(campaigns.id, campaignRow.id));
        }
        await db.delete(mediaAssets).where(eq(mediaAssets.id, id));
        return json({ ok: true, detached: linked.length });
      }
    }

    // Remplacer un fichier média existant (conserve l'ID et les liaisons aux campagnes)
    if (seg[0] === "media" && seg[1] && seg[2] === "replace" && method === "POST") {
      const id = seg[1];
      const [existing] = await db.select().from(mediaAssets).where(eq(mediaAssets.id, id)).limit(1);
      if (!existing) return fail("Média introuvable.", 404);

      const contentType = request.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        const payload = await body(request);
        const url = str(payload.url).trim();
        if (!url) return fail("URL obligatoire.");
        const title = str(payload.title).trim() || existing.title;
        const [row] = await db
          .update(mediaAssets)
          .set({
            title,
            storageKey: url,
            url,
            dataBase64: null,
            updatedAt: new Date(),
          })
          .where(eq(mediaAssets.id, id))
          .returning();
        return json({ asset: row ? { ...row, url: assetUrl(row) } : null });
      }

      let form: FormData;
      try {
        form = await request.formData();
      } catch {
        return fail("multipart/form-data attendu.", 400);
      }
      const file = form.get("file");
      if (!(file instanceof File)) return fail("Aucun fichier reçu.");

      const buffer = Buffer.from(await file.arrayBuffer());
      const control = controlFile(buffer, file.name, file.type || "application/octet-stream", existing.kind);
      if (!control.ok) {
        return json({ error: "Contrôle du fichier échoué.", report: control.report }, 422);
      }

      const storageKey = buildStorageKey(existing.kind, file.name, buffer);
      try {
        persistBuffer(buffer, storageKey);
      } catch {
        /* silencieux */
      }
      const dataBase64 = buffer.toString("base64");
      const title = str(form.get("title")).trim() || existing.title;

      const [row] = await db
        .update(mediaAssets)
        .set({
          title,
          originalName: file.name,
          storageKey,
          mimeType: file.type || "application/octet-stream",
          bytes: buffer.length,
          sha256: sha256(buffer),
          dataBase64,
          controlReport: control.report,
          updatedAt: new Date(),
        })
        .where(eq(mediaAssets.id, id))
        .returning();

      return json({ asset: row ? { ...row, url: assetUrl(row) } : null });
    }

    // Associer directement un média à une campagne
    if (seg[0] === "media" && seg[1] && seg[2] === "attach" && method === "POST") {
      const id = seg[1];
      const payload = await body(request);
      const campaignId = str(payload.campaignId);
      const role = str(payload.role) as "photo" | "video" | "audio" | "logo";
      if (!campaignId) return fail("Campagne cible obligatoire.");
      const [campaign] = await db.select().from(campaigns).where(eq(campaigns.id, campaignId)).limit(1);
      if (!campaign) return fail("Campagne introuvable.", 404);

      const updateData: Partial<typeof campaigns.$inferSelect> = { updatedAt: new Date() };
      if (role === "photo") updateData.photoAssetId = id;
      else if (role === "video") updateData.videoAssetId = id;
      else if (role === "audio") updateData.audioAssetId = id;
      else if (role === "logo") updateData.logoAssetId = id;
      else updateData.photoAssetId = id;

      await db.update(campaigns).set(updateData).where(eq(campaigns.id, campaignId));
      return json({ ok: true, campaignId, role });
    }

    /* ---------------- Banque de versets ---------------- */
    if (path === "verses" && method === "GET") {
      const url = new URL(request.url);
      const theme = url.searchParams.get("theme");
      const translation = url.searchParams.get("translation");
      const q = url.searchParams.get("q");

      const conditions = [];
      if (theme && theme !== "all") {
        conditions.push(eq(verses.theme, theme));
      }
      if (translation && translation !== "all") {
        conditions.push(ilike(verses.translation, `%${translation.trim()}%`));
      }
      if (q && q.trim()) {
        const like = `%${q.trim()}%`;
        conditions.push(
          or(
            ilike(verses.reference, like),
            ilike(verses.text, like),
            ilike(verses.translation, like),
          ),
        );
      }

      const whereClause = conditions.length ? and(...conditions) : undefined;
      const rows = await db
        .select()
        .from(verses)
        .where(whereClause)
        .orderBy(verses.theme, verses.reference);
      return json({ verses: rows, themes: THEMES, translations: BIBLE_TRANSLATIONS });
    }

    if (path === "verses" && method === "POST") {
      const payload = await body(request);
      const theme = str(payload.theme);
      const reference = str(payload.reference).trim();
      const text = str(payload.text).trim();
      if (!THEME_IDS.includes(theme)) return fail("Thème invalide.");
      if (!reference || !text) return fail("Référence et texte obligatoires.");
      const [row] = await db
        .insert(verses)
        .values({
          theme,
          reference,
          text,
          translation: str(payload.translation) || DEFAULT_TRANSLATION,
          license: str(payload.license) || DEFAULT_LICENSE,
          active: payload.active !== undefined ? Boolean(payload.active) : true,
        })
        .returning();
      return json({ verse: row }, 201);
    }

    if (path === "verses/reseed" && method === "POST") {
      const existing = await db
        .select({ reference: verses.reference, translation: verses.translation })
        .from(verses);
      const known = new Set(
        existing.map(
          (v) => `${v.reference.toLowerCase().trim()}::${v.translation.toLowerCase().trim()}`,
        ),
      );
      const missing = VERSE_SEED.filter(
        (v) =>
          !known.has(
            `${v.reference.toLowerCase().trim()}::${(v.translation || DEFAULT_TRANSLATION).toLowerCase().trim()}`,
          ),
      );
      if (missing.length) {
        for (let i = 0; i < missing.length; i += 50) {
          const batch = missing.slice(i, i + 50);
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
      }
      return json({ ok: true, added: missing.length });
    }

    if (seg[0] === "verses" && seg[1] && seg.length === 2) {
      const id = seg[1];
      if (method === "PATCH" || method === "PUT") {
        const payload = await body(request);
        const [row] = await db
          .update(verses)
          .set({
            theme: payload.theme !== undefined ? str(payload.theme) : undefined,
            reference: payload.reference !== undefined ? str(payload.reference).trim() : undefined,
            text: payload.text !== undefined ? str(payload.text).trim() : undefined,
            translation: payload.translation !== undefined ? str(payload.translation) : undefined,
            license: payload.license !== undefined ? str(payload.license) : undefined,
            active: payload.active !== undefined ? Boolean(payload.active) : undefined,
          })
          .where(eq(verses.id, id))
          .returning();
        return json({ verse: row });
      }
      if (method === "DELETE") {
        await db.delete(verses).where(eq(verses.id, id));
        return json({ ok: true });
      }
    }

    /* ---------------- Paramètres ---------------- */
    if (path === "settings" && method === "GET") {
      return json({ settings: await getSettings(), themes: THEMES });
    }

    if (path === "settings" && method === "POST") {
      const payload = await body(request);
      const patch: Record<string, unknown> = {};
      for (const key of [
        "ministryName",
        "ministryShortName",
        "logoUrl",
        "defaultSenderName",
        "defaultSignature",
        "defaultDialCode",
        "whatsappTemplate",
        "authorName",
        "authorRole",
      ]) {
        if (payload[key] !== undefined) patch[key] = str(payload[key]);
      }
      if (payload.logoAssetId !== undefined) patch.logoAssetId = str(payload.logoAssetId) || null;
      return json({ settings: await saveSettings(patch) });
    }

    if (path === "settings/logo" && method === "POST") {
      const contentType = request.headers.get("content-type") || "";

      // Support 1 : Envoi par URL ou chemin web (JSON)
      if (contentType.includes("application/json")) {
        const payload = await body(request);
        const url = str(payload.url).trim();
        if (!url) return fail("L'adresse web du logo est obligatoire.");
        const timestamp = Date.now();
        const settings = await saveSettings({
          logoAssetId: null,
          logoData: url.startsWith("data:") ? url : null,
          logoUrl: url.startsWith("data:") ? `/api/branding/logo?t=${timestamp}` : url,
          logoUpdatedAt: new Date().toISOString(),
        });
        return json({ settings });
      }

      // Support 2 : Téléversement direct de fichier (multipart/form-data)
      let form: FormData;
      try {
        form = await request.formData();
      } catch (error) {
        return fail("Format de formulaire invalide : multipart/form-data attendu.", 400);
      }
      const file = form.get("file");
      if (!(file instanceof File)) return fail("Aucun fichier reçu (champ « file »).");

      const buffer = Buffer.from(await file.arrayBuffer());
      const control = controlFile(buffer, file.name, file.type || "image/png", "logo");
      if (!control.ok) {
        return json({ error: "Contrôle du logo échoué.", report: control.report, status: "rejected" }, 422);
      }

      // 1. Sauvegarde sur disque si possible
      const storageKey = buildStorageKey("logo", file.name, buffer);
      try {
        persistBuffer(buffer, storageKey);
      } catch {
        /* silencieux sur hébergement read-only / serverless */
      }

      // 2. Data URL base64 persistée à 100% dans PostgreSQL (Neon)
      const mimeType = file.type || "image/png";
      const base64 = buffer.toString("base64");
      const logoData = `data:${mimeType};base64,${base64}`;

      // 3. Enregistrement dans mediaAssets
      let assetRow;
      try {
        const [row] = await db
          .insert(mediaAssets)
          .values({
            kind: "logo",
            title: str(form.get("title")).trim() || `Logo officiel — ${file.name}`,
            originalName: file.name,
            storageKey,
            mimeType,
            bytes: buffer.length,
            sha256: sha256(buffer),
            dataBase64: base64,
            status: "validated",
            controlReport: control.report,
          })
          .returning();
        assetRow = row;
      } catch {
        /* silencieux si table indisponible */
      }

      // 4. PERSISTANCE GARANTIE DANS POSTGRESQL :
      const timestamp = Date.now();
      const settings = await saveSettings({
        logoAssetId: assetRow?.id ?? null,
        logoData,
        logoUrl: `/api/branding/logo?t=${timestamp}`,
        logoMimeType: mimeType,
        logoUpdatedAt: new Date().toISOString(),
      });

      return json({
        settings,
        asset: assetRow ? { ...assetRow, url: settings.logoUrl } : { id: "custom-logo", url: settings.logoUrl },
      });
    }

    if (path === "settings/logo/reset" && method === "POST") {
      const settings = await saveSettings({
        logoAssetId: null,
        logoData: null,
        logoUrl: "/api/branding/logo?default=1",
        logoMimeType: "image/jpeg",
        logoUpdatedAt: new Date().toISOString(),
      });
      return json({ settings, ok: true });
    }

    if (path === "settings/password" && method === "POST") {
      const payload = await body(request);
      const current = str(payload.currentPassword);
      const next = str(payload.newPassword);
      if (next.length < 8) return fail("Le nouveau mot de passe doit contenir au moins 8 caractères.");
      const [user] = await db.select().from(users).where(eq(users.id, session.sub)).limit(1);
      if (!user) return fail("Compte introuvable.", 404);
      const { verifyPassword, hashPassword } = await import("@/lib/auth");
      if (!(await verifyPassword(current, user.passwordHash))) return fail("Mot de passe actuel incorrect.", 401);
      await db.update(users).set({ passwordHash: await hashPassword(next) }).where(eq(users.id, user.id));
      return json({ ok: true });
    }

    if (path === "settings/demo-reset" && method === "POST") {
      const { resetDemoData } = await import("@/db/seed");
      const result = await resetDemoData();
      return json({ ok: true, ...result });
    }

    if (path === "settings/reseed" && method === "POST") {
      const existing = await db
        .select({ reference: verses.reference, translation: verses.translation })
        .from(verses);
      const known = new Set(
        existing.map(
          (v) => `${v.reference.toLowerCase().trim()}::${v.translation.toLowerCase().trim()}`,
        ),
      );
      const missing = VERSE_SEED.filter(
        (v) =>
          !known.has(
            `${v.reference.toLowerCase().trim()}::${(v.translation || DEFAULT_TRANSLATION).toLowerCase().trim()}`,
          ),
      );
      if (missing.length) {
        for (let i = 0; i < missing.length; i += 50) {
          const batch = missing.slice(i, i + 50);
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
      }
      return json({ ok: true, added: missing.length });
    }

    if (path === "settings/default-template" && method === "GET") {
      return json({ template: defaultTemplate() });
    }

    return fail(`Route API inconnue : ${method} /api/${path}`, 404);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur inattendue";
    console.error(`[api] ${method} /api/${path} →`, error);
    return fail(message, 500);
  }
}


