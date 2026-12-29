import { ensureSeed } from "@/db/seed";
import { getSettings } from "@/lib/settings";
import { SettingsPanel } from "@/components/admin/Settings";
import type { ClientSettings } from "@/lib/client-types";

export const dynamic = "force-dynamic";

export const metadata = { title: "Paramètres" };

export default async function SettingsPage() {
  await ensureSeed();
  const settings = await getSettings();
  return <SettingsPanel initial={settings as ClientSettings} />;
}
