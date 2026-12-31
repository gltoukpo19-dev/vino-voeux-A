import { and, count, desc, eq, ilike, inArray, isNull, or, sql, sum } from "drizzle-orm";
import { db } from "@/db";
import {
  campaigns,
  mediaAssets,
  recipientViews,
  recipients,
  verses,
  type Campaign,
  type MediaAsset,
  type Recipient,
  type Verse,
} from "@/db/schema";
import { fileUrl } from "@/lib/media";
import { getSettings } from "@/lib/settings";

export function assetUrl(asset: MediaAsset | null | undefined): string | null {
  if (!asset) return null;
  if (asset.url) return asset.url;
  return fileUrl(asset.storageKey);
}

export async function loadAssets(ids: Array<string | null | undefined>) {
  const clean = ids.filter(Boolean) as string[];
  if (!clean.length) return new Map<string, MediaAsset>();
  const rows = await db.select().from(mediaAssets).where(inArray(mediaAssets.id, clean));
  return new Map(rows.map((row) => [row.id, row]));
}

/* ------------------------------------------------------------------ */
/*  Statistiques administrateur                                        */
/* ------------------------------------------------------------------ */

export async function dashboardStats() {
  const [campaignRows] = await db.select({ value: count() }).from(campaigns);
  const [recipientRows] = await db.select({ value: count() }).from(recipients);
  const [linkRows] = await db
    .select({ value: count() })
    .from(recipients)
    .where(and(sql`${recipients.token} is not null`, sql`${recipients.publicUrl} is not null`));
  const [sharedRows] = await db
    .select({ value: count() })
    .from(recipients)
    .where(eq(recipients.shareStatus, "shared"));
  const [preparedRows] = await db
    .select({ value: count() })
    .from(recipients)
    .where(inArray(recipients.shareStatus, ["prepared", "shared"]));
  const [viewedRows] = await db
    .select({ value: count() })
    .from(recipients)
    .where(eq(recipients.viewStatus, "viewed"));
  const [notViewedRows] = await db
    .select({ value: count() })
    .from(recipients)
    .where(eq(recipients.viewStatus, "not_viewed"));
  const [viewsRows] = await db
    .select({ value: sql<number>`coalesce(sum(${recipients.viewCount}), 0)` })
    .from(recipients);
  const [openEvents] = await db.select({ value: count() }).from(recipientViews);
  const [assetRows] = await db.select({ value: count() }).from(mediaAssets);
  const [verseRows] = await db.select({ value: count() }).from(verses).where(eq(verses.active, true));

  const total = Number(recipientRows?.value ?? 0);
  const viewed = Number(viewedRows?.value ?? 0);

  const perCampaign = await db
    .select({
      id: campaigns.id,
      name: campaigns.name,
      year: campaigns.year,
      status: campaigns.status,
      recipients: count(recipients.id),
      viewed: sql<number>`count(case when ${recipients.viewStatus} = 'viewed' then 1 end)`,
      shared: sql<number>`count(case when ${recipients.shareStatus} = 'shared' then 1 end)`,
    })
    .from(campaigns)
    .leftJoin(recipients, eq(recipients.campaignId, campaigns.id))
    .groupBy(campaigns.id)
    .orderBy(desc(campaigns.createdAt));

  return {
    campaigns: Number(campaignRows?.value ?? 0),
    recipients: total,
    links: Number(linkRows?.value ?? 0),
    prepared: Number(preparedRows?.value ?? 0),
    shared: Number(sharedRows?.value ?? 0),
    viewed,
    notViewed: Number(notViewedRows?.value ?? 0),
    totalViews: Number(viewsRows?.value ?? 0),
    openEvents: Number(openEvents?.value ?? 0),
    openRate: total ? Math.round((viewed / total) * 100) : 0,
    shareRate: total ? Math.round((Number(sharedRows?.value ?? 0) / total) * 100) : 0,
    assets: Number(assetRows?.value ?? 0),
    verses: Number(verseRows?.value ?? 0),
    perCampaign: perCampaign.map((row) => ({
      id: row.id,
      name: row.name,
      year: row.year,
      status: row.status,
      recipients: Number(row.recipients ?? 0),
      viewed: Number(row.viewed ?? 0),
      shared: Number(row.shared ?? 0),
      openRate: Number(row.recipients ?? 0)
        ? Math.round((Number(row.viewed ?? 0) / Number(row.recipients ?? 0)) * 100)
        : 0,
    })),
  };
}

export type DashboardStats = Awaited<ReturnType<typeof dashboardStats>>;

/* ------------------------------------------------------------------ */
/*  Cartes publiques                                                   */
/* ------------------------------------------------------------------ */

export type CardPayload = {
  state: "ok" | "expired" | "not_started" | "not_found";
  recipient: {
    firstName: string;
    lastName: string;
    personalMessage: string | null;
  };
  campaign: {
    id: string;
    name: string;
    year: number;
    senderName: string;
    signature: string;
    defaultMessage: string;
    mediaMode: string;
    backgroundStyle: string;
    accentColor: string;
    startDate: string | null;
    endDate: string | null;
  };
  verse: { reference: string; text: string; theme: string; translation: string } | null;
  media: {
    photo: string | null;
    video: string | null;
    audio: string | null;
    logo: string | null;
    photoTitle: string | null;
  };
  view: { count: number };
};

export async function getCardByToken(token: string): Promise<CardPayload | null> {
  // Nettoyage robuste du jeton pour tolérer la ponctuation de fin ajoutée par WhatsApp / SMS / Facebook
  const cleanToken = (token || "").trim().replace(/[./,\s)]+$/, "");
  const [recipient] = await db
    .select()
    .from(recipients)
    .where(or(eq(recipients.token, cleanToken), ilike(recipients.token, cleanToken)))
    .limit(1);
  if (!recipient) return null;

  const [campaign] = await db
    .select()
    .from(campaigns)
    .where(eq(campaigns.id, recipient.campaignId))
    .limit(1);
  if (!campaign) return null;

  const verse: Verse | null = recipient.verseId
    ? ((await db.select().from(verses).where(eq(verses.id, recipient.verseId)).limit(1))[0] ?? null)
    : null;

  const assets = await loadAssets([
    campaign.photoAssetId,
    campaign.videoAssetId,
    campaign.audioAssetId,
    campaign.logoAssetId,
  ]);
  const photo = campaign.photoAssetId ? assets.get(campaign.photoAssetId) : null;
  const video = campaign.videoAssetId ? assets.get(campaign.videoAssetId) : null;
  const audio = campaign.audioAssetId ? assets.get(campaign.audioAssetId) : null;
  const logo = campaign.logoAssetId ? assets.get(campaign.logoAssetId) : null;
  const settings = await getSettings();

  const now = new Date();
  let state: CardPayload["state"] = "ok";

  // Règle de validité des liens :
  // 1. Si la campagne est explicitement clôturée par l'administrateur
  if (campaign.status === "closed") {
    state = "expired";
  } else {
    // 2. Date de début : ne bloque que si la date est strictement dans le futur (marge de 60s pour l'horloge)
    if (campaign.startDate && now.getTime() < campaign.startDate.getTime() - 60_000) {
      state = "not_started";
    }

    // 3. Date d'expiration : N'EXPIRE QUE SI l'administrateur a expressément activé hasEndExpiry
    //    ET que la date de fin est strictement dépassée.
    //    Si hasEndExpiry est désactivé (défaut), le lien reste valide en permanence sans expiration injustifiée.
    if (campaign.hasEndExpiry && campaign.endDate) {
      if (now.getTime() > campaign.endDate.getTime()) {
        state = "expired";
      }
    }
  }

  return {
    state,
    recipient: {
      firstName: recipient.firstName,
      lastName: recipient.lastName,
      personalMessage: recipient.personalMessage,
    },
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
      startDate: campaign.startDate ? campaign.startDate.toISOString() : null,
      endDate: campaign.endDate ? campaign.endDate.toISOString() : null,
    },
    verse: verse
      ? {
          reference: verse.reference,
          text: verse.text,
          theme: verse.theme,
          translation: verse.translation,
        }
      : null,
    media: {
      photo: assetUrl(photo) || "/demo/carte-etoiles.jpg",
      video: assetUrl(video),
      audio: assetUrl(audio) || "/audio/ambiance-vino.wav",
      logo:
        settings.logoData ||
        (logo ? assetUrl(logo) : null) ||
        settings.logoUrl ||
        "/branding/vino-esvi-logo.png",
      photoTitle: photo?.title ?? null,
    },
    view: { count: recipient.viewCount },
  };
}

/** Enregistre une consultation : première ouverture = carte consultée. */
export async function recordView(token: string, event: string, meta: { userAgent?: string | null; referer?: string | null }) {
  const [recipient] = await db
    .select({ id: recipients.id, viewStatus: recipients.viewStatus, viewCount: recipients.viewCount })
    .from(recipients)
    .where(eq(recipients.token, token))
    .limit(1);
  if (!recipient) return null;

  await db.insert(recipientViews).values({
    recipientId: recipient.id,
    event,
    userAgent: meta.userAgent ?? null,
    referer: meta.referer ?? null,
  });

  const now = new Date();
  if (event === "open") {
    await db
      .update(recipients)
      .set({
        viewCount: recipient.viewCount + 1,
        viewStatus: "viewed",
        firstViewedAt: recipient.viewStatus === "viewed" ? undefined : now,
        lastViewedAt: now,
        updatedAt: now,
      })
      .where(eq(recipients.id, recipient.id));
  }
  return { viewCount: recipient.viewCount + (event === "open" ? 1 : 0) };
}

/* ------------------------------------------------------------------ */
/*  Listes                                                             */
/* ------------------------------------------------------------------ */

export async function listCampaigns() {
  const rows = await db.select().from(campaigns).orderBy(desc(campaigns.createdAt));
  const counts = await db
    .select({
      campaignId: recipients.campaignId,
      total: count(),
      viewed: sql<number>`count(case when ${recipients.viewStatus} = 'viewed' then 1 end)`,
      shared: sql<number>`count(case when ${recipients.shareStatus} = 'shared' then 1 end)`,
      prepared: sql<number>`count(case when ${recipients.shareStatus} in ('prepared','shared') then 1 end)`,
    })
    .from(recipients)
    .groupBy(recipients.campaignId);
  const map = new Map(counts.map((c) => [c.campaignId, c]));
  const assets = await loadAssets(rows.flatMap((r) => [r.photoAssetId, r.videoAssetId, r.audioAssetId]));

  return rows.map((row: Campaign) => {
    const stats = map.get(row.id);
    return {
      ...row,
      stats: {
        recipients: Number(stats?.total ?? 0),
        viewed: Number(stats?.viewed ?? 0),
        shared: Number(stats?.shared ?? 0),
        prepared: Number(stats?.prepared ?? 0),
        notViewed: Number(stats?.total ?? 0) - Number(stats?.viewed ?? 0),
      },
      photoUrl: assetUrl(row.photoAssetId ? assets.get(row.photoAssetId) : null),
      hasAudio: Boolean(row.audioAssetId),
      hasVideo: Boolean(row.videoAssetId),
    };
  });
}

export type RecipientFilters = {
  campaignId?: string | null;
  q?: string | null;
  shareStatus?: string | null;
  viewStatus?: string | null;
  limit?: number;
};

export async function listRecipients(filters: RecipientFilters) {
  const conditions = [];
  if (filters.campaignId) conditions.push(eq(recipients.campaignId, filters.campaignId));
  if (filters.q) {
    const like = `%${filters.q}%`;
    conditions.push(
      or(
        ilike(recipients.firstName, like),
        ilike(recipients.lastName, like),
        ilike(recipients.whatsapp, like),
        ilike(recipients.internalCode, like),
      ),
    );
  }
  if (filters.shareStatus) conditions.push(eq(recipients.shareStatus, filters.shareStatus as never));
  if (filters.viewStatus) conditions.push(eq(recipients.viewStatus, filters.viewStatus as never));

  const where = conditions.length ? and(...conditions) : undefined;
  const rows: Recipient[] = await db
    .select()
    .from(recipients)
    .where(where)
    .orderBy(desc(recipients.createdAt))
    .limit(filters.limit ?? 500);

  const verseRows = await db
    .select()
    .from(verses)
    .where(rows.length ? inArray(verses.id, rows.map((r) => r.verseId).filter(Boolean) as string[]) : sql`false`);
  const verseMap = new Map(verseRows.map((v) => [v.id, v]));
  const campaignRows = await db
    .select({ id: campaigns.id, name: campaigns.name, year: campaigns.year })
    .from(campaigns);
  const campaignMap = new Map(campaignRows.map((c) => [c.id, c]));

  return rows.map((row) => ({
    ...row,
    verse: row.verseId ? verseMap.get(row.verseId) ?? null : null,
    campaignName: campaignMap.get(row.campaignId)?.name ?? "—",
    campaignYear: campaignMap.get(row.campaignId)?.year ?? null,
  }));
}

export type RecipientRow = Awaited<ReturnType<typeof listRecipients>>[number];

export async function getCampaignDetail(id: string) {
  const [campaign] = await db.select().from(campaigns).where(eq(campaigns.id, id)).limit(1);
  if (!campaign) return null;
  const assets = await loadAssets([
    campaign.photoAssetId,
    campaign.videoAssetId,
    campaign.audioAssetId,
    campaign.logoAssetId,
  ]);
  const people = await listRecipients({ campaignId: id, limit: 2000 });
  return {
    campaign,
    assets: {
      photo: campaign.photoAssetId ? assets.get(campaign.photoAssetId) ?? null : null,
      video: campaign.videoAssetId ? assets.get(campaign.videoAssetId) ?? null : null,
      audio: campaign.audioAssetId ? assets.get(campaign.audioAssetId) ?? null : null,
      logo: campaign.logoAssetId ? assets.get(campaign.logoAssetId) ?? null : null,
    },
    recipients: people,
  };
}

export async function findDuplicates(whatsapp: string, campaignId?: string | null, excludeId?: string | null) {
  const conditions = [ilike(recipients.whatsapp, whatsapp)];
  if (campaignId) conditions.push(eq(recipients.campaignId, campaignId));
  if (excludeId) conditions.push(sql`${recipients.id} <> ${excludeId}`);
  const rows = await db.select().from(recipients).where(and(...conditions));
  return rows;
}

export async function nextInternalCode(campaign: Campaign): Promise<string> {
  const [row] = await db
    .select({ value: count() })
    .from(recipients)
    .where(eq(recipients.campaignId, campaign.id));
  const n = Number(row?.value ?? 0) + 1;
  return `VN-${campaign.year}-${String(n).padStart(4, "0")}`;
}

export { isNull, sum };
