export type WhatsappMessageInput = {
  template: string;
  firstName: string;
  lastName?: string | null;
  link: string;
  senderName: string;
  year: number;
  campaignName: string;
  verseText?: string | null;
  verseReference?: string | null;
  personalMessage?: string | null;
};

/** Remplace les jetons {prenom}, {nom}, {lien}, {expediteur}, {annee}, {campagne},
 *  {verset}, {reference}, {message} dans le modèle de l'administrateur. */
export function buildWhatsappMessage(input: WhatsappMessageInput): string {
  const template = input.template?.trim() ? input.template : defaultTemplate();
  const map: Record<string, string> = {
    prenom: input.firstName || "bien-aimé(e)",
    nom: input.lastName ?? "",
    lien: input.link,
    expediteur: input.senderName,
    annee: String(input.year),
    campagne: input.campaignName,
    verset: input.verseText ?? "",
    reference: input.verseReference ?? "",
    message: input.personalMessage ?? "",
  };
  let out = template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in map ? map[key] : match,
  );
  out = out.replace(/\n{3,}/g, "\n\n").trim();
  if (!out.includes(input.link)) out = `${out}\n\n${input.link}`;
  return out;
}

export const DEFAULT_WHATSAPP_TEMPLATE =
  "Bonjour {prenom} 👋\n\n{expediteur} vous envoie ses vœux personnalisés pour {annee}.\n" +
  "Ouvrez votre carte personnelle ici : {lien}\n\nQue Dieu vous bénisse ! ✨";

export function defaultTemplate(): string {
  return DEFAULT_WHATSAPP_TEMPLATE;
}

/** Lien wa.me — la distribution reste manuelle : l'administrateur clique et envoie. */
export function whatsappLink(phoneE164: string, text: string): string {
  const digits = phoneE164.replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function whatsappApiLink(phoneE164: string, text: string): string {
  const digits = phoneE164.replace(/\D/g, "");
  return `https://api.whatsapp.com/send?phone=${digits}&text=${encodeURIComponent(text)}`;
}
