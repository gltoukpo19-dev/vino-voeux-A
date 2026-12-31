/* Types JSON échangés entre l'interface d'administration et l'API. */

export type ClientCampaign = {
  id: string;
  name: string;
  year: number;
  senderName: string;
  signature: string;
  defaultMessage: string;
  startDate: string | null;
  endDate: string | null;
  themes: string[];
  mediaMode: "photo" | "video" | "both";
  photoAssetId: string | null;
  videoAssetId: string | null;
  audioAssetId: string | null;
  logoAssetId: string | null;
  backgroundStyle: string;
  accentColor: string;
  autoVerse: boolean;
  verseTranslation: string;
  whatsappTemplate: string;
  status: "draft" | "active" | "closed";
  timeZone?: string;
  hasEndExpiry?: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ClientCampaignSummary = ClientCampaign & {
  stats: { recipients: number; viewed: number; shared: number; prepared: number; notViewed: number };
  photoUrl: string | null;
  hasAudio: boolean;
  hasVideo: boolean;
};

export type ClientAsset = {
  id: string;
  kind: "image" | "video" | "audio" | "logo";
  title: string;
  originalName: string;
  storageKey: string;
  mimeType: string;
  bytes: number;
  sha256: string;
  status: "validated" | "rejected";
  controlReport: string[];
  createdAt: string;
  url: string;
};

export type ClientVerse = {
  id: string;
  theme: string;
  reference: string;
  text: string;
  translation: string;
  license: string;
  active: boolean;
};

export type ClientRecipient = {
  id: string;
  internalCode: string;
  campaignId: string;
  firstName: string;
  lastName: string;
  whatsapp: string;
  personalMessage: string | null;
  token: string;
  publicUrl: string | null;
  link?: string;
  verseId: string | null;
  shareStatus: "pending" | "generated" | "prepared" | "shared";
  viewStatus: "not_viewed" | "viewed";
  viewCount: number;
  firstViewedAt: string | null;
  lastViewedAt: string | null;
  preparedAt: string | null;
  sharedAt: string | null;
  createdAt: string;
  verse: ClientVerse | null;
  campaignName: string;
  campaignYear: number | null;
};

export type ClientSettings = {
  ministryName: string;
  ministryShortName: string;
  logoAssetId: string | null;
  logoUrl: string;
  logoData?: string | null;
  logoUpdatedAt?: string | null;
  defaultSenderName: string;
  defaultSignature: string;
  defaultDialCode: string;
  whatsappTemplate: string;
  authorName: string;
  authorRole: string;
};

export type ImportRow = {
  firstName: string;
  lastName: string;
  whatsapp: string;
  personalMessage: string;
  internalCode: string;
  reason?: string;
};
