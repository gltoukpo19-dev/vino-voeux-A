import { requireAdmin } from "@/lib/auth";
import { Dashboard } from "@/components/admin/Dashboard";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const session = await requireAdmin();
  return <Dashboard adminName={session.name} />;
}
