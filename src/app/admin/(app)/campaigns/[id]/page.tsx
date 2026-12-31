import { Suspense } from "react";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { campaigns } from "@/db/schema";
import { desc } from "drizzle-orm";
import { ensureSeed } from "@/db/seed";
import { getSettings } from "@/lib/settings";
import { assetUrl, getCampaignDetail } from "@/server/queries";
import { CampaignDetail } from "@/components/admin/CampaignDetail";
import type { ClientCampaign, ClientRecipient } from "@/lib/client-types";
import { Spinner } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function CampaignDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await ensureSeed();
  const { id } = await params;
  const detail = await getCampaignDetail(id);
  if (!detail) notFound();

  const settings = await getSettings();
  const campaignRows = await db
    .select({ id: campaigns.id, name: campaigns.name, year: campaigns.year })
    .from(campaigns)
    .orderBy(desc(campaigns.createdAt));

  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center gap-3 py-24 text-cream/60">
          <Spinner className="h-5 w-5" /> Chargement de la campagne…
        </div>
      }
    >
      <CampaignDetail
        campaign={detail.campaign as unknown as ClientCampaign}
        media={{
          photoUrl: assetUrl(detail.assets.photo),
          videoUrl: assetUrl(detail.assets.video),
          audioUrl: assetUrl(detail.assets.audio),
          logoUrl: detail.assets.logo ? assetUrl(detail.assets.logo) : settings.logoUrl || "/branding/vino-esvi-logo.png",
        }}
        recipients={detail.recipients as unknown as ClientRecipient[]}
        campaigns={campaignRows}
      />
    </Suspense>
  );
}
