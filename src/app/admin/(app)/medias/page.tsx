import { ensureSeed } from "@/db/seed";
import { MediaLibrary } from "@/components/admin/MediaLibrary";
import { db } from "@/db";
import { mediaAssets } from "@/db/schema";
import { assetUrl } from "@/server/queries";
import { desc } from "drizzle-orm";
import type { ClientAsset } from "@/lib/client-types";

export const dynamic = "force-dynamic";

export const metadata = { title: "Bibliothèque multimédia" };

export default async function MediaPage() {
  await ensureSeed();
  let initialAssets: ClientAsset[] = [];
  try {
    const rows = await db.select().from(mediaAssets).orderBy(desc(mediaAssets.createdAt));
    initialAssets = rows.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
      url: assetUrl(row) ?? `/api/files/${row.storageKey}`,
    })) as unknown as ClientAsset[];
  } catch (error) {
    console.warn("[MediaPage] Erreur lecture initiale médias :", error);
  }

  return <MediaLibrary initialAssets={initialAssets} />;
}
