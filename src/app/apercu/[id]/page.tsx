import { db } from "@/db";
import { campaigns, recipients } from "@/db/schema";
import { eq } from "drizzle-orm";
import { ensureSeed } from "@/db/seed";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { candidateVerses } from "@/lib/verses";
import { assetUrl, getCardByToken, loadAssets } from "@/server/queries";
import { CardExperience, type CardData } from "@/components/CardExperience";

export const dynamic = "force-dynamic";

/**
 * Aperçu administrateur d'une carte : aucune consultation n'est enregistrée,
 * le lien reste interne à l'espace /admin.
 */
export default async function CampaignPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  await ensureSeed();
  await requireAdmin();
  const { id } = await params;

  const [campaign] = await db.select().from(campaigns).where(eq(campaigns.id, id)).limit(1);
  if (!campaign) {
    return (
      <main className="bg-cosmos grid min-h-screen place-items-center px-6 text-center">
        <p className="text-cream/70">Campagne introuvable.</p>
      </main>
    );
  }

  const [sample] = await db
    .select()
    .from(recipients)
    .where(eq(recipients.campaignId, campaign.id))
    .limit(1);

  let card: CardData | null = null;
  if (sample) {
    card = (await getCardByToken(sample.token)) as unknown as CardData | null;
  }

  if (!card) {
    const settings = await getSettings();
    const assets = await loadAssets([campaign.photoAssetId, campaign.videoAssetId, campaign.audioAssetId, campaign.logoAssetId]);
    const candidates = await candidateVerses(campaign.themes);
    const verse = candidates.length ? candidates[candidates.length % 2 === 0 ? 0 : candidates.length - 1] : null;
    card = {
      state: "ok",
      recipient: { firstName: "Aperçu", lastName: "", personalMessage: null },
      campaign: {
        id: campaign.id,
        name: campaign.name,
        year: campaign.year,
        senderName: campaign.senderName || settings.defaultSenderName,
        signature: campaign.signature || settings.defaultSignature,
        defaultMessage: campaign.defaultMessage,
        mediaMode: campaign.mediaMode,
        backgroundStyle: campaign.backgroundStyle,
        accentColor: campaign.accentColor,
        startDate: campaign.startDate?.toISOString() ?? null,
        endDate: campaign.endDate?.toISOString() ?? null,
      },
      verse: verse
        ? { reference: verse.reference, text: verse.text, theme: verse.theme, translation: verse.translation }
        : null,
      media: {
        photo: assetUrl(campaign.photoAssetId ? assets.get(campaign.photoAssetId) : null),
        video: assetUrl(campaign.videoAssetId ? assets.get(campaign.videoAssetId) : null),
        audio: assetUrl(campaign.audioAssetId ? assets.get(campaign.audioAssetId) : null),
        logo: campaign.logoAssetId
          ? assetUrl(assets.get(campaign.logoAssetId))
          : settings.logoUrl || "/branding/vino-esvi-logo.png",
        photoTitle: null,
      },
      view: { count: 0 },
    };
  }

  return <CardExperience token={`apercu-${campaign.id}`} card={card} />;
}
