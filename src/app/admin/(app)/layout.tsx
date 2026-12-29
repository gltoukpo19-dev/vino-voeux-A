import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/auth";
import { ensureSeed } from "@/db/seed";
import { getSettings } from "@/lib/settings";
import { AdminShell } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Espace administrateur",
  robots: { index: false, follow: false },
};

export default async function ProtectedAdminLayout({ children }: { children: ReactNode }) {
  await ensureSeed();
  const session = await requireAdmin();
  const settings = await getSettings();

  return (
    <AdminShell
      user={{ email: session.email, name: session.name }}
      logoUrl={settings.logoUrl}
      ministryShortName={settings.ministryShortName}
    >
      {children}
    </AdminShell>
  );
}
