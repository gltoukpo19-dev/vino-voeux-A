import { defineConfig } from "drizzle-kit";

// Drizzle-kit charge automatiquement le fichier .env à la racine.
// Ce bloc try/catch évite l'erreur "Cannot find module 'dotenv'"
// si les dépendances locales n'ont pas encore été installées.
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require("dotenv").config();
} catch {
  /* silencieux si dotenv n'est pas résolu dans node_modules */
}

export default defineConfig({
  schema: "./src/db/schema.ts",
  dialect: "postgresql",
  dbCredentials: {
    url:
      process.env.DATABASE_URL ||
      "postgresql://postgres:postgres@127.0.0.1:5432/app_db",
  },
});
