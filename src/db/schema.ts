import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
  index,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ */
/*  Enums                                                              */
/* ------------------------------------------------------------------ */

export const mediaKindEnum = pgEnum("media_kind", [
  "image",
  "video",
  "audio",
  "logo",
]);

export const assetStatusEnum = pgEnum("asset_status", [
  "validated",
  "rejected",
]);

export const shareStatusEnum = pgEnum("share_status", [
  "pending",
  "generated",
  "prepared",
  "shared",
]);

export const viewStatusEnum = pgEnum("view_status", ["not_viewed", "viewed"]);

export const campaignStatusEnum = pgEnum("campaign_status", [
  "draft",
  "active",
  "closed",
]);

export const mediaModeEnum = pgEnum("media_mode", ["photo", "video", "both"]);

/* ------------------------------------------------------------------ */
/*  Utilisateurs (espace administrateur)                               */
/* ------------------------------------------------------------------ */

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  fullName: varchar("full_name", { length: 180 }).notNull().default("Administrateur"),
  role: varchar("role", { length: 32 }).notNull().default("admin"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/*  Campagnes de vœux                                                  */
/* ------------------------------------------------------------------ */

export const campaigns = pgTable(
  "campaigns",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 200 }).notNull(),
    year: integer("year").notNull().default(new Date().getFullYear()),
    senderName: varchar("sender_name", { length: 180 }).notNull().default(""),
    signature: text("signature").notNull().default(""),
    defaultMessage: text("default_message").notNull().default(""),
    startDate: timestamp("start_date", { withTimezone: true }),
    endDate: timestamp("end_date", { withTimezone: true }),
    themes: jsonb("themes").$type<string[]>().notNull().default([]),
    mediaMode: mediaModeEnum("media_mode").notNull().default("photo"),
    photoAssetId: uuid("photo_asset_id"),
    videoAssetId: uuid("video_asset_id"),
    audioAssetId: uuid("audio_asset_id"),
    logoAssetId: uuid("logo_asset_id"),
    backgroundStyle: varchar("background_style", { length: 40 }).notNull().default("nuit-etoilee"),
    accentColor: varchar("accent_color", { length: 20 }).notNull().default("#f5c451"),
    autoVerse: boolean("auto_verse").notNull().default(true),
    verseTranslation: varchar("verse_translation", { length: 120 })
      .notNull()
      .default("Louis Segond 1910 (domaine public)"),
    whatsappTemplate: text("whatsapp_template").notNull().default(""),
    status: campaignStatusEnum("status").notNull().default("draft"),
    timeZone: varchar("time_zone", { length: 80 }).notNull().default("Africa/Porto-Novo"),
    hasEndExpiry: boolean("has_end_expiry").notNull().default(false), // True seulement si l'admin a expressément coché une expiration
    createdBy: uuid("created_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("campaigns_status_idx").on(table.status)],
);

/* ------------------------------------------------------------------ */
/*  Bibliothèque multimédia                                            */
/* ------------------------------------------------------------------ */

export const mediaAssets = pgTable(
  "media_assets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: mediaKindEnum("kind").notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    originalName: text("original_name").notNull(),
    storageKey: text("storage_key").notNull(),
    mimeType: varchar("mime_type", { length: 140 }).notNull(),
    bytes: integer("bytes").notNull().default(0),
    width: integer("width"),
    height: integer("height"),
    durationMs: integer("duration_ms"),
    sha256: varchar("sha256", { length: 64 }).notNull(),
    status: assetStatusEnum("status").notNull().default("validated"),
    controlReport: jsonb("control_report").$type<string[]>().notNull().default([]),
    dataBase64: text("data_base64"), // Contenu binaire encodé en base64 pour persistance permanente dans PostgreSQL
    url: text("url"), // URL d'accès direct ou permanent
    campaignId: uuid("campaign_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("media_kind_idx").on(table.kind)],
);

/* ------------------------------------------------------------------ */
/*  Banque de versets bibliques                                        */
/* ------------------------------------------------------------------ */

export const verses = pgTable(
  "verses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    theme: varchar("theme", { length: 80 }).notNull(),
    reference: varchar("reference", { length: 140 }).notNull(),
    text: text("text").notNull(),
    translation: varchar("translation", { length: 140 }).notNull().default("Louis Segond 1910"),
    license: varchar("license", { length: 220 }).notNull().default("Domaine public"),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("verses_theme_idx").on(table.theme)],
);

/* ------------------------------------------------------------------ */
/*  Destinataires                                                      */
/* ------------------------------------------------------------------ */

export const recipients = pgTable(
  "recipients",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    internalCode: varchar("internal_code", { length: 48 }).notNull(),
    campaignId: uuid("campaign_id").notNull(),
    firstName: varchar("first_name", { length: 120 }).notNull(),
    lastName: varchar("last_name", { length: 160 }).notNull().default(""),
    whatsapp: varchar("whatsapp", { length: 32 }).notNull(),
    personalMessage: text("personal_message"),
    token: varchar("token", { length: 40 }).notNull().unique(),
    publicUrl: text("public_url"),
    verseId: uuid("verse_id"),
    shareStatus: shareStatusEnum("share_status").notNull().default("pending"),
    viewStatus: viewStatusEnum("view_status").notNull().default("not_viewed"),
    viewCount: integer("view_count").notNull().default(0),
    firstViewedAt: timestamp("first_viewed_at", { withTimezone: true }),
    lastViewedAt: timestamp("last_viewed_at", { withTimezone: true }),
    preparedAt: timestamp("prepared_at", { withTimezone: true }),
    sharedAt: timestamp("shared_at", { withTimezone: true }),
    lastShareNote: text("last_share_note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("recipients_campaign_idx").on(table.campaignId),
    index("recipients_whatsapp_idx").on(table.whatsapp),
  ],
);

/* ------------------------------------------------------------------ */
/*  Journal des consultations                                          */
/* ------------------------------------------------------------------ */

export const recipientViews = pgTable("recipient_views", {
  id: uuid("id").primaryKey().defaultRandom(),
  recipientId: uuid("recipient_id").notNull(),
  viewedAt: timestamp("viewed_at", { withTimezone: true }).notNull().defaultNow(),
  userAgent: text("user_agent"),
  referer: text("referer"),
  event: varchar("event", { length: 40 }).notNull().default("open"),
});

/* ------------------------------------------------------------------ */
/*  Paramètres applicatifs (logo officiel, URL publique, etc.)         */
/* ------------------------------------------------------------------ */

export const appSettings = pgTable("app_settings", {
  key: varchar("key", { length: 64 }).primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Campaign = typeof campaigns.$inferSelect;
export type Recipient = typeof recipients.$inferSelect;
export type Verse = typeof verses.$inferSelect;
export type MediaAsset = typeof mediaAssets.$inferSelect;
export type AppUser = typeof users.$inferSelect;
