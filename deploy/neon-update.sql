-- ============================================================
--  VINO Vœux — Script de mise à jour pour Neon PostgreSQL
--  À exécuter dans Neon SQL Editor si vous avez DÉJÀ créé les tables
--  (ajoute les nouvelles colonnes sans toucher à vos données existantes)
-- ============================================================

ALTER TABLE media_assets ADD COLUMN IF NOT EXISTS data_base64 text;
ALTER TABLE media_assets ADD COLUMN IF NOT EXISTS url text;
ALTER TABLE media_assets ADD COLUMN IF NOT EXISTS updated_at timestamp with time zone DEFAULT now();

ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS time_zone varchar(80) DEFAULT 'Africa/Porto-Novo' NOT NULL;
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS has_end_expiry boolean DEFAULT false NOT NULL;
