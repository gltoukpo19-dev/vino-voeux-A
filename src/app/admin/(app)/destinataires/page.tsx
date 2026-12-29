import { db } from "@/db";
import { campaigns } from "@/db/schema";
import { desc } from "drizzle-orm";
import { ensureSeed } from "@/db/seed";
import { RecipientsTable } from "@/components/admin/RecipientsTable";
import { SectionTitle } from "@/components/ui";

export const dynamic = "force-dynamic";

export const metadata = { title: "Mes destinataires" };

export default async function RecipientsPage({
  searchParams,
}: {
  searchParams: Promise<{ campagne?: string }>;
}) {
  await ensureSeed();
  const params = await searchParams;
  const rows = await db
    .select({ id: campaigns.id, name: campaigns.name, year: campaigns.year })
    .from(campaigns)
    .orderBy(desc(campaigns.createdAt));
  const preferred = params.campagne ?? rows[0]?.id ?? "";

  return (
    <div>
      <SectionTitle
        title="Mes destinataires"
        subtitle="Ajout, modification, import Excel / CSV, détection des numéros en double, recherche par prénom ou numéro, sélection multiple et préparation des messages WhatsApp."
        icon="users"
      />
      {rows.length === 0 ? (
        <div className="panel p-8 text-center text-sm text-cream/60">
          Créez d'abord une campagne dans <span className="text-gold-200">Nouvelle campagne</span> pour pouvoir
          enregistrer des destinataires.
        </div>
      ) : (
        <RecipientsTable campaigns={rows} campaignId={preferred} />
      )}
    </div>
  );
}
