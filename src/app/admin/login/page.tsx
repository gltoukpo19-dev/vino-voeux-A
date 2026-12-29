import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Icon } from "@/components/ui";
import { LoginForm } from "@/components/admin/LoginForm";
import { StarField } from "@/components/StarField";
import { getSession } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { ensureSeed } from "@/db/seed";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Connexion administrateur",
  robots: { index: false, follow: false },
};

export default async function AdminLoginPage() {
  await ensureSeed();
  const session = await getSession();
  if (session) redirect("/admin");
  const settings = await getSettings();

  return (
    <main className="bg-cosmos relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-12">
      <StarField stars={80} particles={18} seed={9} />
      <div className="relative z-10 w-full max-w-md">
        <div className="anim-fade mb-4 flex items-center justify-between gap-3">
          <a href="/" className="btn btn-ghost btn-sm">
            <Icon name="arrowLeft" className="h-4 w-4" /> Retour à l'accueil
          </a>
          <a href="/guide" className="btn btn-ghost btn-sm">
            <Icon name="file" className="h-4 w-4" /> Guide d'installation
          </a>
        </div>
        <LoginForm logoUrl={settings.logoUrl} ministryName={settings.ministryName} />
      </div>
    </main>
  );
}
