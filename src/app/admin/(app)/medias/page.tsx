import { ensureSeed } from "@/db/seed";
import { MediaLibrary } from "@/components/admin/MediaLibrary";

export const dynamic = "force-dynamic";

export const metadata = { title: "Bibliothèque multimédia" };

export default async function MediaPage() {
  await ensureSeed();
  return <MediaLibrary />;
}
