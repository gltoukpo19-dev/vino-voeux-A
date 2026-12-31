-- ============================================================
--  VINO Vœux — Script SQL de création des tables pour Neon PostgreSQL
--  Ministère VINO-ESVI · Concepteur : Guy Landry Toukpo-Berger
--
--  UTILISATION :
--  1. Ouvrez votre console Neon : https://console.neon.tech
--  2. Cliquez sur votre projet -> "SQL Editor"
--  3. Collez l'intégralité de ce script et cliquez sur "Run"
--  Toutes les tables, types énumérés et index sont créés immédiatement !
-- ============================================================

-- 1. Types énumérés
CREATE TYPE "public"."asset_status" AS ENUM('validated', 'rejected');
CREATE TYPE "public"."campaign_status" AS ENUM('draft', 'active', 'closed');
CREATE TYPE "public"."media_kind" AS ENUM('image', 'video', 'audio', 'logo');
CREATE TYPE "public"."media_mode" AS ENUM('photo', 'video', 'both');
CREATE TYPE "public"."share_status" AS ENUM('pending', 'generated', 'prepared', 'shared');
CREATE TYPE "public"."view_status" AS ENUM('not_viewed', 'viewed');

-- 2. Paramètres applicatifs (logo officiel, expéditeur par défaut, etc.)
CREATE TABLE IF NOT EXISTS "app_settings" (
	"key" varchar(64) PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

-- 3. Utilisateurs administrateurs
CREATE TABLE IF NOT EXISTS "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(255) NOT NULL UNIQUE,
	"password_hash" text NOT NULL,
	"full_name" varchar(180) DEFAULT 'Administrateur' NOT NULL,
	"role" varchar(32) DEFAULT 'admin' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

-- 4. Campagnes de vœux
CREATE TABLE IF NOT EXISTS "campaigns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(200) NOT NULL,
	"year" integer DEFAULT 2026 NOT NULL,
	"sender_name" varchar(180) DEFAULT '' NOT NULL,
	"signature" text DEFAULT '' NOT NULL,
	"default_message" text DEFAULT '' NOT NULL,
	"start_date" timestamp with time zone,
	"end_date" timestamp with time zone,
	"themes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"media_mode" "media_mode" DEFAULT 'photo' NOT NULL,
	"photo_asset_id" uuid,
	"video_asset_id" uuid,
	"audio_asset_id" uuid,
	"logo_asset_id" uuid,
	"background_style" varchar(40) DEFAULT 'nuit-etoilee' NOT NULL,
	"accent_color" varchar(20) DEFAULT '#f5c451' NOT NULL,
	"auto_verse" boolean DEFAULT true NOT NULL,
	"verse_translation" varchar(120) DEFAULT 'Louis Segond 1910 (domaine public)' NOT NULL,
	"whatsapp_template" text DEFAULT '' NOT NULL,
	"status" "campaign_status" DEFAULT 'draft' NOT NULL,
	"time_zone" varchar(80) DEFAULT 'Africa/Porto-Novo' NOT NULL,
	"has_end_expiry" boolean DEFAULT false NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

-- 5. Bibliothèque multimédia
CREATE TABLE IF NOT EXISTS "media_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "media_kind" NOT NULL,
	"title" varchar(200) NOT NULL,
	"original_name" text NOT NULL,
	"storage_key" text NOT NULL,
	"mime_type" varchar(140) NOT NULL,
	"bytes" integer DEFAULT 0 NOT NULL,
	"width" integer,
	"height" integer,
	"duration_ms" integer,
	"sha256" varchar(64) NOT NULL,
	"status" "asset_status" DEFAULT 'validated' NOT NULL,
	"control_report" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"data_base64" text,
	"url" text,
	"campaign_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

-- 6. Banque de versets bibliques
CREATE TABLE IF NOT EXISTS "verses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"theme" varchar(80) NOT NULL,
	"reference" varchar(140) NOT NULL,
	"text" text NOT NULL,
	"translation" varchar(140) DEFAULT 'Louis Segond 1910' NOT NULL,
	"license" varchar(220) DEFAULT 'Domaine public' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

-- 7. Destinataires
CREATE TABLE IF NOT EXISTS "recipients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"internal_code" varchar(48) NOT NULL,
	"campaign_id" uuid NOT NULL,
	"first_name" varchar(120) NOT NULL,
	"last_name" varchar(160) DEFAULT '' NOT NULL,
	"whatsapp" varchar(32) NOT NULL,
	"personal_message" text,
	"token" varchar(40) NOT NULL UNIQUE,
	"public_url" text,
	"verse_id" uuid,
	"share_status" "share_status" DEFAULT 'pending' NOT NULL,
	"view_status" "view_status" DEFAULT 'not_viewed' NOT NULL,
	"view_count" integer DEFAULT 0 NOT NULL,
	"first_viewed_at" timestamp with time zone,
	"last_viewed_at" timestamp with time zone,
	"prepared_at" timestamp with time zone,
	"shared_at" timestamp with time zone,
	"last_share_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

-- 8. Journal des consultations
CREATE TABLE IF NOT EXISTS "recipient_views" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"recipient_id" uuid NOT NULL,
	"viewed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_agent" text,
	"referer" text,
	"event" varchar(40) DEFAULT 'open' NOT NULL
);

-- 9. Index de performance
CREATE INDEX IF NOT EXISTS "campaigns_status_idx" ON "campaigns" ("status");
CREATE INDEX IF NOT EXISTS "media_kind_idx" ON "media_assets" ("kind");
CREATE INDEX IF NOT EXISTS "recipients_campaign_idx" ON "recipients" ("campaign_id");
CREATE INDEX IF NOT EXISTS "recipients_whatsapp_idx" ON "recipients" ("whatsapp");
CREATE INDEX IF NOT EXISTS "verses_theme_idx" ON "verses" ("theme");
