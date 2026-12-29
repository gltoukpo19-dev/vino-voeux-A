import { ensureSeed } from "@/db/seed";
import { VerseBank } from "@/components/admin/VerseBank";

export const dynamic = "force-dynamic";

export const metadata = { title: "Banque de versets bibliques" };

export default async function VersesPage() {
  await ensureSeed();
  return <VerseBank />;
}
