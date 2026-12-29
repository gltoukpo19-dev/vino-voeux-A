import { ensureSeed } from "@/db/seed";
import { getSettings } from "@/lib/settings";
import { CampaignWizard } from "@/components/admin/CampaignWizard";

export const dynamic = "force-dynamic";

export const metadata = { title: "Nouvelle campagne" };

export default async function NewCampaignPage() {
  await ensureSeed();
  const settings = await getSettings();
  return (
    <CampaignWizard
      defaults={{ senderName: settings.defaultSenderName, signature: settings.defaultSignature }}
    />
  );
}
