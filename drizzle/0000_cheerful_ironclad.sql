CREATE TYPE "public"."asset_status" AS ENUM('validated', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."campaign_status" AS ENUM('draft', 'active', 'closed');--> statement-breakpoint
CREATE TYPE "public"."media_kind" AS ENUM('image', 'video', 'audio', 'logo');--> statement-breakpoint
CREATE TYPE "public"."media_mode" AS ENUM('photo', 'video', 'both');--> statement-breakpoint
CREATE TYPE "public"."share_status" AS ENUM('pending', 'generated', 'prepared', 'shared');--> statement-breakpoint
CREATE TYPE "public"."view_status" AS ENUM('not_viewed', 'viewed');--> statement-breakpoint
CREATE TABLE "app_settings" (
	"key" varchar(64) PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "campaigns" (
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
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "media_assets" (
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
	"campaign_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recipient_views" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"recipient_id" uuid NOT NULL,
	"viewed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_agent" text,
	"referer" text,
	"event" varchar(40) DEFAULT 'open' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recipients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"internal_code" varchar(48) NOT NULL,
	"campaign_id" uuid NOT NULL,
	"first_name" varchar(120) NOT NULL,
	"last_name" varchar(160) DEFAULT '' NOT NULL,
	"whatsapp" varchar(32) NOT NULL,
	"personal_message" text,
	"token" varchar(40) NOT NULL,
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
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "recipients_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(255) NOT NULL,
	"password_hash" text NOT NULL,
	"full_name" varchar(180) DEFAULT 'Administrateur' NOT NULL,
	"role" varchar(32) DEFAULT 'admin' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"theme" varchar(80) NOT NULL,
	"reference" varchar(140) NOT NULL,
	"text" text NOT NULL,
	"translation" varchar(140) DEFAULT 'Louis Segond 1910' NOT NULL,
	"license" varchar(220) DEFAULT 'Domaine public' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "campaigns_status_idx" ON "campaigns" USING btree ("status");--> statement-breakpoint
CREATE INDEX "media_kind_idx" ON "media_assets" USING btree ("kind");--> statement-breakpoint
CREATE INDEX "recipients_campaign_idx" ON "recipients" USING btree ("campaign_id");--> statement-breakpoint
CREATE INDEX "recipients_whatsapp_idx" ON "recipients" USING btree ("whatsapp");--> statement-breakpoint
CREATE INDEX "verses_theme_idx" ON "verses" USING btree ("theme");