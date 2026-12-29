import { listCampaigns } from "@/server/queries";
import { ensureSeed } from "@/db/seed";
import { CampaignsList } from "@/components/admin/CampaignsList";
import type { ClientCampaignSummary } from "@/lib/client-types";

export const dynamic = "force-dynamic";

export const metadata = { title: "Mes campagnes" };

export default async function CampaignsPage() {
  await ensureSeed();
  const campaigns = (await listCampaigns()) as unknown as ClientCampaignSummary[];
  return <CampaignsList initial={campaigns} />;
}
