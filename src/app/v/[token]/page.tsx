import type { Metadata } from "next";
import { headers } from "next/headers";
import { ensureSeed } from "@/db/seed";
import { getCardByToken, recordView } from "@/server/queries";
import { CardExperience, type CardData } from "@/components/CardExperience";
import { StarField } from "@/components/StarField";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  await ensureSeed();
  const { token } = await params;
  const card = await getCardByToken(token);
  if (!card) {
    return { title: "Carte introuvable", robots: { index: false, follow: false } };
  }
  return {
    title: `Mon Vœu pour Toi — ${card.recipient.firstName}`,
    description: `Carte de vœux personnalisée de ${card.campaign.senderName || "VINO-ESVI"} pour ${card.recipient.firstName}.`,
    robots: { index: false, follow: false },
    openGraph: {
      title: `Mon Vœu pour Toi — ${card.recipient.firstName}`,
      description: "Ouvrez votre carte de vœux personnelle : message, parole biblique et musique.",
      type: "website",
      locale: "fr_FR",
    },
  };
}

export default async function RecipientCardPage({ params }: Props) {
  await ensureSeed();
  const { token } = await params;
  const card = await getCardByToken(token);

  if (!card) {
    return (
      <main className="bg-cosmos relative flex min-h-screen items-center justify-center overflow-hidden px-6">
        <StarField stars={50} particles={10} seed={5} />
        <div className="panel anim-scale-in relative max-w-lg p-8 text-center">
          <h1 className="serif text-3xl font-semibold text-cream">Carte introuvable</h1>
          <p className="mt-3 text-sm text-cream/65">
            Ce lien personnel n'existe pas ou a été supprimé. Vérifiez l'adresse complète reçue sur WhatsApp, ou
            demandez à l'expéditeur de générer un nouveau lien.
          </p>
          <p className="mt-6 text-xs uppercase tracking-[0.2em] text-gold-300/70">VINO Vœux · Ministère VINO-ESVI</p>
        </div>
      </main>
    );
  }

  // Une consultation = un chargement réel de la carte par le destinataire.
  if (card.state === "ok") {
    const h = await headers();
    await recordView(token, "open", {
      userAgent: h.get("user-agent"),
      referer: h.get("referer"),
    });
  }

  return <CardExperience token={token} card={card as unknown as CardData} />;
}
