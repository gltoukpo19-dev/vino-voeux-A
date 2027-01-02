/**
 * Banque de versets bibliques multi-traductions — VINO Vœux
 *
 * Traductions intégrées :
 * 1. Louis Segond 1910 (LSG) — DOMAINE PUBLIC :
 *    Traduction protestante classique de référence, poétique et fidèle,
 *    libre de droits pour toute reproduction et intégration.
 *
 * 2. Bible de Jérusalem (BJ) — © Les Éditions du Cerf, Paris (1973, 1998) :
 *    Traduction catholique de référence de l'École biblique et archéologique
 *    française de Jérusalem, reconnue pour sa rigueur exégétique et sa
 *    beauté littéraire. Courtes citations autorisées pour méditation spirituelle.
 *
 * 3. Bible du Semeur (BDS) — Texte copyright © 1992, 1999, 2015 Biblica, Inc. :
 *    Traduction évangélique contemporaine en français courant axée sur
 *    l'équivalence dynamique. Courtes citations autorisées selon les directives
 *    d'usage loyal de Biblica (jusqu'à 500 versets sans autorisation écrite préalable).
 *
 * 4. Segond 21 (S21) — Texte copyright © 2007 Société Biblique de Genève :
 *    « L'original avec les mots d'aujourd'hui ». Révision contemporaine accessible.
 */

export type Theme = {
  id: string;
  label: string;
  hint: string;
  emoji: string;
};

export const THEMES: Theme[] = [
  { id: "esperance", label: "Espérance", hint: "Confiance dans l'avenir que Dieu prépare", emoji: "✦" },
  { id: "paix", label: "Paix", hint: "Sérénité du cœur et tranquillité de l'âme", emoji: "❂" },
  { id: "amour", label: "Amour", hint: "Affection, charité, liens du cœur", emoji: "❤" },
  { id: "protection", label: "Protection divine", hint: "Garde, sécurité, délivrance", emoji: "⛨" },
  { id: "sante", label: "Santé et réconfort", hint: "Guérison, consolation, force dans l'épreuve", emoji: "✚" },
  { id: "sagesse", label: "Sagesse", hint: "Discernement, conduite éclairée", emoji: "☀" },
  { id: "reussite", label: "Réussite dans les projets", hint: "Travail, entreprise, études, accomplissement", emoji: "➤" },
  { id: "gratitude", label: "Gratitude", hint: "Action de grâces et louange", emoji: "❦" },
  { id: "foi", label: "Foi et persévérance", hint: "Fermeté, endurance, confiance active", emoji: "✜" },
  { id: "renouveau", label: "Renouveau spirituel", hint: "Nouvelle année, nouveau départ, transformation", emoji: "❈" },
  { id: "famille", label: "Bénédiction familiale", hint: "Foyer, couple, enfants, famille", emoji: "⌂" },
];

export const THEME_IDS = THEMES.map((t) => t.id);

export function themeLabel(id: string): string {
  return THEMES.find((t) => t.id === id)?.label ?? id;
}

export type BibleTranslation = {
  id: string;
  code: string;
  name: string;
  shortLabel: string;
  publisher: string;
  year: string;
  license: string;
  isPublicDomain: boolean;
  badgeTone: "gold" | "purple" | "green" | "blue";
  badgeClass: string;
  description: string;
};

export const BIBLE_TRANSLATIONS: BibleTranslation[] = [
  {
    id: "lsg",
    code: "LSG",
    name: "Louis Segond 1910",
    shortLabel: "LSG (1910)",
    publisher: "Alliance Biblique",
    year: "1910",
    license: "Domaine public — Reproduction et intégration libres sans redevance ni restriction",
    isPublicDomain: true,
    badgeTone: "gold",
    badgeClass: "badge-gold",
    description: "Traduction protestante classique de référence, poétique et rigoureuse, tombée dans le domaine public.",
  },
  {
    id: "bj",
    code: "BJ",
    name: "Bible de Jérusalem",
    shortLabel: "Jérusalem (BJ)",
    publisher: "Éditions du Cerf",
    year: "1998",
    license: "Texte © Les Éditions du Cerf, Paris — Courte citation autorisée à des fins de méditation et d'édification spirituelle",
    isPublicDomain: false,
    badgeTone: "purple",
    badgeClass: "badge-purple",
    description: "Traduction catholique renommée de l'École biblique de Jérusalem, remarquable par sa beauté littéraire et sa fidélité aux langues originales hébreu et grec.",
  },
  {
    id: "bds",
    code: "BDS",
    name: "Bible du Semeur",
    shortLabel: "Semeur (BDS)",
    publisher: "Biblica, Inc.",
    year: "2015",
    license: "Texte copyright © 1992, 1999, 2015 Biblica, Inc. — Courtes citations autorisées avec mention de source",
    isPublicDomain: false,
    badgeTone: "green",
    badgeClass: "badge-green",
    description: "Traduction évangélique contemporaine en français courant vivant, axée sur l'équivalence dynamique pour une compréhension immédiate.",
  },
  {
    id: "s21",
    code: "S21",
    name: "Segond 21",
    shortLabel: "Segond 21 (S21)",
    publisher: "Société Biblique de Genève",
    year: "2007",
    license: "Texte copyright © 2007 Société Biblique de Genève — Courtes citations autorisées avec mention de source",
    isPublicDomain: false,
    badgeTone: "blue",
    badgeClass: "badge-blue",
    description: "« L'original avec les mots d'aujourd'hui ». Version contemporaine rigoureuse et accessible au grand public.",
  },
];

export function getTranslationInfo(translationName: string): BibleTranslation {
  const norm = (translationName || "").toLowerCase().trim();
  if (norm.includes("jérusalem") || norm.includes("jerusalem") || norm === "bj") {
    return BIBLE_TRANSLATIONS[1];
  }
  if (norm.includes("semeur") || norm === "bds") {
    return BIBLE_TRANSLATIONS[2];
  }
  if (norm.includes("segond 21") || norm === "s21") {
    return BIBLE_TRANSLATIONS[3];
  }
  return BIBLE_TRANSLATIONS[0];
}

/** Normalise une référence pour le regroupement comparatif multi-traductions (ex. "Jérémie 29:11"). */
export function normalizeReference(ref: string): string {
  return (ref || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

export type SeedVerse = {
  theme: string;
  reference: string;
  text: string;
  translation?: string;
  license?: string;
};

export const DEFAULT_TRANSLATION = "Louis Segond 1910";
export const DEFAULT_LICENSE =
  "Domaine public — Louis Segond 1910, reproduction et intégration libres";

export const BJ_TRANSLATION = "Bible de Jérusalem";
export const BJ_LICENSE =
  "Texte © Les Éditions du Cerf, Paris — Courte citation autorisée pour édification spirituelle";

export const BDS_TRANSLATION = "Bible du Semeur";
export const BDS_LICENSE =
  "Texte copyright © 1992, 1999, 2015 Biblica, Inc. — Courtes citations autorisées avec mention de source";

export const S21_TRANSLATION = "Segond 21";
export const S21_LICENSE =
  "Texte copyright © 2007 Société Biblique de Genève — Courtes citations autorisées avec mention de source";

export const VERSE_SEED: SeedVerse[] = [
  /* ================================================================ */
  /*  1. ESPÉRANCE (esperance)                                         */
  /* ================================================================ */
  // --- Louis Segond 1910 (LSG)
  {
    theme: "esperance",
    reference: "Jérémie 29:11",
    text: "Car je connais les projets que j'ai formés sur vous, dit l'Éternel, projets de paix et non de malheur, afin de vous donner un avenir et de l'espérance.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "esperance",
    reference: "Romains 15:13",
    text: "Que le Dieu de l'espérance vous remplisse de toute joie et de toute paix dans la foi, pour que vous abondiez en espérance, par la puissance du Saint-Esprit !",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "esperance",
    reference: "Psaume 42:6",
    text: "Pourquoi t'abats-tu, mon âme, et gémis-tu au dedans de moi ? Espère en Dieu, car je le louerai encore ; il est mon salut et mon Dieu.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "esperance",
    reference: "Ésaïe 40:31",
    text: "Mais ceux qui se confient en l'Éternel renouvellent leur force. Ils prennent le vol comme les aigles ; ils courent, et ne se lassent point, ils marchent, et ne se fatiguent point.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "esperance",
    reference: "1 Pierre 1:3",
    text: "Béni soit Dieu, le Père de notre Seigneur Jésus-Christ, qui, selon sa grande miséricorde, nous a régénérés, pour une espérance vivante, par la résurrection de Jésus-Christ d'entre les morts.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "esperance",
    reference: "Hébreux 6:19",
    text: "Cette espérance, nous la possédons comme une ancre de l'âme, sûre et solide.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  // --- Bible de Jérusalem (BJ)
  {
    theme: "esperance",
    reference: "Jérémie 29:11",
    text: "Car moi, je sais les desseins que j'ai conçus pour vous, oracle de Yahvé, desseins de paix et non de malheur, pour vous donner un avenir et une espérance.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "esperance",
    reference: "Romains 15:13",
    text: "Que le Dieu de l'espérance vous donne en plénitude dans votre foi la joie et la paix, pour que l'espérance surabonde en vous par la vertu de l'Esprit Saint !",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "esperance",
    reference: "Ésaïe 40:31",
    text: "Mais ceux qui espèrent en Yahvé renouvellent leur force, ils déploient leurs ailes comme des aigles, ils courent sans s'épuiser, ils marchent sans se fatiguer.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "esperance",
    reference: "Psaume 42:6",
    text: "Pourquoi te replier, mon âme, et gémir sur moi ? Espère en Dieu, je le louerai encore, le salut de ma face et mon Dieu !",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "esperance",
    reference: "1 Pierre 1:3",
    text: "Béni soit le Dieu et Père de notre Seigneur Jésus Christ : dans sa grande miséricorde, il nous a régénérés par la résurrection de Jésus Christ d'entre les morts, pour une vivante espérance.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "esperance",
    reference: "Psaume 71:5",
    text: "C'est toi, mon Seigneur, mon espoir, Yahvé, ma foi dès ma jeunesse !",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  // --- Bible du Semeur (BDS)
  {
    theme: "esperance",
    reference: "Jérémie 29:11",
    text: "Car moi je connais les projets que j'ai conçus en votre faveur, déclare l'Éternel : ce sont des projets de paix et non de malheur, afin de vous assurer un avenir plein d'espérance.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "esperance",
    reference: "Romains 15:13",
    text: "Que le Dieu de l'espérance vous remplisse de toute joie et de sa paix par votre confiance en lui, afin que vous débordiez d'espérance par la puissance du Saint-Esprit !",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "esperance",
    reference: "Ésaïe 40:31",
    text: "Mais ceux qui comptent sur l'Éternel renouvellent leur force : ils prennent leur envol comme de jeunes aigles ; sans se lasser, ils courent, ils marchent en avant, et ne s'épuisent pas.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "esperance",
    reference: "Psaume 42:6",
    text: "Pourquoi t'abattre, mon âme, et gémir en moi ? Mets ton espoir en Dieu ! Je le louerai encore : il est mon Sauveur et mon Dieu.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "esperance",
    reference: "Hébreux 6:19",
    text: "Cette espérance est pour notre âme comme une ancre sûre et solide qui pénètre au-delà du rideau du sanctuaire.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  // --- Segond 21 (S21)
  {
    theme: "esperance",
    reference: "Jérémie 29:11",
    text: "En effet, moi, je connais les projets que je forme pour vous, déclare l'Éternel, projets de paix et non de malheur, afin de vous donner un avenir et de l'espérance.",
    translation: S21_TRANSLATION,
    license: S21_LICENSE,
  },

  /* ================================================================ */
  /*  2. PAIX (paix)                                                   */
  /* ================================================================ */
  // --- Louis Segond 1910 (LSG)
  {
    theme: "paix",
    reference: "Jean 14:27",
    text: "Je vous laisse la paix, je vous donne ma paix. Je ne vous donne pas comme le monde donne. Que votre cœur ne se trouble point, et ne s'alarme point.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "paix",
    reference: "Philippiens 4:7",
    text: "Et la paix de Dieu, qui surpasse toute intelligence, gardera vos cœurs et vos pensées en Jésus-Christ.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "paix",
    reference: "Nombres 6:26",
    text: "Que l'Éternel tourne sa face vers toi, et qu'il te donne la paix !",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "paix",
    reference: "Ésaïe 26:3",
    text: "À celui qui est ferme dans ses sentiments tu assures la paix, la paix, parce qu'il se confie en toi.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "paix",
    reference: "2 Thessaloniciens 3:16",
    text: "Que le Seigneur de la paix vous donne lui-même la paix en tout temps, de toute manière ! Que le Seigneur soit avec vous tous !",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "paix",
    reference: "Psaume 29:11",
    text: "L'Éternel donne la force à son peuple ; l'Éternel bénit son peuple et le rend heureux.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  // --- Bible de Jérusalem (BJ)
  {
    theme: "paix",
    reference: "Jean 14:27",
    text: "Je vous laisse la paix ; c'est ma paix que je vous donne ; ce n'est pas à la manière du monde que je vous la donne. Que votre cœur ne se trouble ni ne s'effraie.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "paix",
    reference: "Philippiens 4:7",
    text: "Et la paix de Dieu, qui surpasse toute intelligence, gardera vos cœurs et vos pensées dans le Christ Jésus.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "paix",
    reference: "Nombres 6:26",
    text: "Que Yahvé tourne vers toi son visage et te donne la paix !",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "paix",
    reference: "Ésaïe 26:3",
    text: "À l'esprit ferme tu assures la paix, une paix parfaite, parce qu'il a foi en toi.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "paix",
    reference: "2 Thessaloniciens 3:16",
    text: "Que le Seigneur de la paix vous donne lui-même la paix en tout temps et de toute manière ! Que le Seigneur soit avec vous tous !",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  // --- Bible du Semeur (BDS)
  {
    theme: "paix",
    reference: "Jean 14:27",
    text: "Je vous laisse la paix, c'est ma paix que je vous donne. Je ne vous la donne pas comme le monde la donne. Que votre cœur ne se trouble pas et ne s'alarme pas.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "paix",
    reference: "Philippiens 4:7",
    text: "Alors la paix de Dieu, qui surpasse tout ce qu'on peut concevoir, gardera votre cœur et vos pensées sous la protection de Jésus-Christ.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "paix",
    reference: "Nombres 6:26",
    text: "Que l'Éternel te regarde avec bienveillance et qu'il t'accorde la paix !",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "paix",
    reference: "Ésaïe 26:3",
    text: "À celui dont le cœur est ferme, tu assures une paix parfaite, parce qu'il se confie en toi.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "paix",
    reference: "Colossiens 3:15",
    text: "Que la paix de Christ, à laquelle vous avez été appelés pour former un seul corps, règne dans vos cœurs. Soyez reconnaissants !",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },

  /* ================================================================ */
  /*  3. AMOUR (amour)                                                 */
  /* ================================================================ */
  // --- Louis Segond 1910 (LSG)
  {
    theme: "amour",
    reference: "1 Corinthiens 13:13",
    text: "Maintenant donc ces trois choses demeurent : la foi, l'espérance, la charité ; mais la plus grande de ces choses, c'est la charité.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "amour",
    reference: "1 Jean 4:19",
    text: "Pour nous, nous l'aimons, parce qu'il nous a aimés le premier.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "amour",
    reference: "Jérémie 31:3",
    text: "Je t'aime d'un amour éternel ; c'est pourquoi je te conserve ma bonté.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "amour",
    reference: "Romains 8:38-39",
    text: "Car j'ai l'assurance que ni la mort ni la vie, ni les anges ni les dominations, ni les choses présentes ni les choses à venir, ni les puissances, ni la hauteur, ni la profondeur, ni aucune autre créature ne pourra nous séparer de l'amour de Dieu manifesté en Jésus-Christ notre Seigneur.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "amour",
    reference: "1 Pierre 4:8",
    text: "Avant tout, ayez les uns pour les autres une ardente charité, car la charité couvre une multitude de péchés.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "amour",
    reference: "1 Jean 4:7",
    text: "Bien-aimés, aimons-nous les uns les autres ; car l'amour est de Dieu, et quiconque aime est né de Dieu et connaît Dieu.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  // --- Bible de Jérusalem (BJ)
  {
    theme: "amour",
    reference: "1 Corinthiens 13:13",
    text: "Maintenant donc demeurent foi, espérance, charité, ces trois choses, mais la plus grande d'entre elles, c'est la charité.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "amour",
    reference: "1 Jean 4:19",
    text: "Pour nous, aimons, parce que lui nous a aimés le premier.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "amour",
    reference: "Jérémie 31:3",
    text: "C'est d'un amour éternel que je t'ai aimée, aussi t'ai-je maintenu ma faveur.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "amour",
    reference: "Romains 8:38-39",
    text: "J'en ai l'assurance : ni mort ni vie, ni anges ni principautés, ni présent ni avenir, ni puissances, ni hauteur ni profondeur, ni aucune autre créature ne pourra nous séparer de l'amour de Dieu manifesté dans le Christ Jésus notre Seigneur.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "amour",
    reference: "1 Jean 4:7",
    text: "Bien-aimés, aimons-nous les uns les autres, car l'amour est de Dieu, et quiconque aime est né de Dieu et connaît Dieu.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  // --- Bible du Semeur (BDS)
  {
    theme: "amour",
    reference: "1 Corinthiens 13:13",
    text: "Trois choses demeurent : la foi, l'espérance et l'amour, mais la plus grande d'entre elles, c'est l'amour.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "amour",
    reference: "1 Jean 4:19",
    text: "Quant à nous, nous aimons parce que Dieu nous a aimés le premier.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "amour",
    reference: "Jérémie 31:3",
    text: "De loin, l'Éternel m'est apparu : Je t'aime d'un amour éternel, c'est pourquoi je te conserve ma bonté.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "amour",
    reference: "1 Pierre 4:8",
    text: "Avant tout, aimez-vous ardemment les uns les autres, car l'amour pardonne un grand nombre de péchés.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "amour",
    reference: "Jean 15:12",
    text: "Voici mon commandement : Aimez-vous les uns les autres comme je vous ai aimés.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },

  /* ================================================================ */
  /*  4. PROTECTION DIVINE (protection)                                */
  /* ================================================================ */
  // --- Louis Segond 1910 (LSG)
  {
    theme: "protection",
    reference: "Psaume 91:11",
    text: "Car il ordonnera à ses anges de te garder dans toutes tes voies.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "protection",
    reference: "Psaume 121:7-8",
    text: "L'Éternel te gardera de tout mal, il gardera ton âme ; l'Éternel gardera ton départ et ton arrivée, dès maintenant et à jamais.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "protection",
    reference: "Ésaïe 41:10",
    text: "Ne crains rien, car je suis avec toi ; ne promène pas des regards inquiets, car je suis ton Dieu ; je te fortifie, je viens à ton secours, je te soutiens de ma droite triomphante.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "protection",
    reference: "Proverbes 18:10",
    text: "Le nom de l'Éternel est une tour forte ; le juste s'y réfugie et se trouve en sûreté.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "protection",
    reference: "Psaume 46:2",
    text: "Dieu est pour nous un refuge et un appui, un secours qui ne manque jamais dans la détresse.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "protection",
    reference: "Psaume 91:1",
    text: "Celui qui demeure sous l'abri du Très-Haut repose à l'ombre du Tout-Puissant.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  // --- Bible de Jérusalem (BJ)
  {
    theme: "protection",
    reference: "Psaume 91:11",
    text: "Car il a pour toi donné ordre à ses anges de te garder en toutes tes voies.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "protection",
    reference: "Psaume 121:7-8",
    text: "Yahvé te garde de tout mal, il garde ton âme ; Yahvé garde ton départ et ton retour, dès maintenant et à jamais.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "protection",
    reference: "Ésaïe 41:10",
    text: "Ne crains pas, car je suis avec toi ; ne sois pas angoissé, car je suis ton Dieu ; je te fortifie, oui, je viens à ton aide, oui, je te soutiens par ma droite triomphante.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "protection",
    reference: "Proverbes 18:10",
    text: "Tour forte, le nom de Yahvé : le juste y court, il est en sécurité.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "protection",
    reference: "Psaume 46:2",
    text: "Dieu est pour nous refuge et force, secours dans l'angoisse toujours offert.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  // --- Bible du Semeur (BDS)
  {
    theme: "protection",
    reference: "Psaume 91:11",
    text: "Car il donnera ordre à ses anges de te garder dans toutes tes entreprises.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "protection",
    reference: "Psaume 121:7-8",
    text: "L'Éternel te gardera de tout mal : il gardera ta vie. L'Éternel veillera sur toi depuis ton départ jusqu'à ton retour, dès maintenant et à jamais.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "protection",
    reference: "Ésaïe 41:10",
    text: "Ne sois pas effrayé, car je suis avec toi ; ne sois pas angoissé, car moi je suis ton Dieu. Je te fortifie, je viens à ton secours, je te soutiens de ma main droite victorieuse.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "protection",
    reference: "Proverbes 18:10",
    text: "L'Éternel est comme une tour forte : le juste y court et s'y trouve en sécurité.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "protection",
    reference: "Psaume 23:4",
    text: "Même si je marche dans la vallée de l'ombre de la mort, je ne redoute aucun mal, car tu es avec moi : ta houlette et ton bâton me rassurent.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },

  /* ================================================================ */
  /*  5. SANTÉ ET RÉCONFORT (sante)                                    */
  /* ================================================================ */
  // --- Louis Segond 1910 (LSG)
  {
    theme: "sante",
    reference: "Jérémie 30:17",
    text: "Car je te rétablirai, je te guérirai de tes plaies, dit l'Éternel.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "sante",
    reference: "Psaume 103:2-3",
    text: "Mon âme, bénis l'Éternel, et n'oublie aucun de ses bienfaits ! C'est lui qui pardonne toutes tes iniquités, qui guérit toutes tes maladies.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "sante",
    reference: "Ésaïe 40:29",
    text: "Il donne de la force à celui qui est fatigué, et il augmente la vigueur de celui qui tombe en défaillance.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "sante",
    reference: "Matthieu 11:28",
    text: "Venez à moi, vous tous qui êtes fatigués et chargés, et je vous donnerai du repos.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "sante",
    reference: "3 Jean 1:2",
    text: "Bien-aimé, je souhaite que tu prospères à tous égards et sois en bonne santé, comme prospère l'état de ton âme.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "sante",
    reference: "Psaume 34:19",
    text: "L'Éternel est près de ceux qui ont le cœur brisé, et il sauve ceux qui ont l'esprit dans l'abattement.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "sante",
    reference: "Exode 15:26",
    text: "Je suis l'Éternel, qui te guérit.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  // --- Bible de Jérusalem (BJ)
  {
    theme: "sante",
    reference: "Jérémie 30:17",
    text: "Oui, je te rendrai la santé, je guérirai tes blessures, oracle de Yahvé.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "sante",
    reference: "Psaume 103:2-3",
    text: "Bénis Yahvé, mon âme, n'oublie aucun de ses bienfaits ! Lui qui pardonne toutes tes offenses, qui guérit toutes tes maladies.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "sante",
    reference: "Ésaïe 40:29",
    text: "Il donne la force à celui qui est épuisé, et à qui manque de vigueur il prodigue l'énergie.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "sante",
    reference: "Matthieu 11:28",
    text: "Venez à moi, vous tous qui peinez et ployez sous le fardeau, et moi je vous soulagerai.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "sante",
    reference: "3 Jean 1:2",
    text: "Bien-aimé, je souhaite que tu prospères à tous égards et te portes bien, comme prospère ton âme.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  // --- Bible du Semeur (BDS)
  {
    theme: "sante",
    reference: "Jérémie 30:17",
    text: "Mais je ferai venir ta guérison, et je cicatriserai tes plaies, l'Éternel le déclare.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "sante",
    reference: "Psaume 103:2-3",
    text: "Bénis l'Éternel, ô mon âme, et n'oublie aucun de ses bienfaits ! C'est lui qui pardonne toutes tes fautes, qui guérit toutes tes maladies.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "sante",
    reference: "Matthieu 11:28",
    text: "Venez à moi, vous tous qui êtes accablés sous le poids d'un lourd fardeau, et je vous donnerai du repos.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "sante",
    reference: "3 Jean 1:2",
    text: "Cher ami, je souhaite que tu prospères à tous égards et que tu sois en aussi bonne santé physique que spirituelle.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "sante",
    reference: "Psaume 34:19",
    text: "L'Éternel est proche de ceux qui ont le cœur brisé, il délivre ceux dont l'esprit est abattu.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },

  /* ================================================================ */
  /*  6. SAGESSE (sagesse)                                             */
  /* ================================================================ */
  // --- Louis Segond 1910 (LSG)
  {
    theme: "sagesse",
    reference: "Proverbes 3:5-6",
    text: "Confie-toi en l'Éternel de tout ton cœur, et ne t'appuie pas sur ta sagesse ; reconnais-le dans toutes tes voies, et il aplanira tes sentiers.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "sagesse",
    reference: "Jacques 1:5",
    text: "Si quelqu'un d'entre vous manque de sagesse, qu'il la demande à Dieu, qui donne à tous simplement et sans reproche, et elle lui sera donnée.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "sagesse",
    reference: "Psaume 119:105",
    text: "Ta parole est une lampe à mes pieds, et une lumière sur mon sentier.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "sagesse",
    reference: "Proverbes 2:6",
    text: "Car l'Éternel donne la sagesse ; de sa bouche sortent la connaissance et l'intelligence.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "sagesse",
    reference: "Colossiens 3:16",
    text: "Que la parole de Christ habite parmi vous abondamment ; instruisez-vous et exhortez-vous les uns les autres en toute sagesse.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  // --- Bible de Jérusalem (BJ)
  {
    theme: "sagesse",
    reference: "Proverbes 3:5-6",
    text: "De tout ton cœur fie-toi à Yahvé, ne t'appuie pas sur ta propre intelligence ; en toutes tes démarches reconnais-le, et lui aplanira tes chemins.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "sagesse",
    reference: "Jacques 1:5",
    text: "Si l'un de vous manque de sagesse, qu'il la demande à Dieu — il donne à tous généreusement, sans récriminer — et elle lui sera donnée.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "sagesse",
    reference: "Psaume 119:105",
    text: "Une lampe sur mes pas, ta parole, une lumière sur ma route.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "sagesse",
    reference: "Proverbes 2:6",
    text: "Car c'est Yahvé qui donne la sagesse, de sa bouche sortent science et discernement.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  // --- Bible du Semeur (BDS)
  {
    theme: "sagesse",
    reference: "Proverbes 3:5-6",
    text: "Mets ta confiance en l'Éternel de tout ton cœur, et ne te repose pas sur ta propre intelligence. Cherche à connaître sa volonté dans tout ce que tu entreprends, et il aplanira tes sentiers.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "sagesse",
    reference: "Jacques 1:5",
    text: "Si l'un de vous manque de sagesse, qu'il la demande à Dieu, qui donne à tous simplement et sans reproche, et elle lui sera donnée.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "sagesse",
    reference: "Psaume 119:105",
    text: "Ta parole est comme une lampe qui guide tous mes pas, elle est une lumière éclairant mon chemin.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "sagesse",
    reference: "Jacques 3:17",
    text: "La sagesse qui vient d'en haut est d'abord pure, puis pacifique, bienveillante, conciliante, pleine de compassion et de bons fruits, sans partialité et sans hypocrisie.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },

  /* ================================================================ */
  /*  7. RÉUSSITE DANS LES PROJETS (reussite)                          */
  /* ================================================================ */
  // --- Louis Segond 1910 (LSG)
  {
    theme: "reussite",
    reference: "Philippiens 4:13",
    text: "Je puis tout par celui qui me fortifie.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "reussite",
    reference: "Josué 1:9",
    text: "Ne t'ai-je pas donné cet ordre : Fortifie-toi et prends courage ? Ne t'effraie point et ne t'épouvante point, car l'Éternel, ton Dieu, est avec toi dans tout ce que tu entreprendras.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "reussite",
    reference: "Psaume 20:5",
    text: "Qu'il te donne ce que ton cœur désire, et qu'il accomplisse tous tes desseins !",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "reussite",
    reference: "Proverbes 16:3",
    text: "Recommande à l'Éternel tes œuvres, et tes projets réussiront.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "reussite",
    reference: "Proverbes 10:22",
    text: "C'est la bénédiction de l'Éternel qui enrichit, et il ne la fait suivre d'aucun chagrin.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "reussite",
    reference: "Psaume 1:3",
    text: "Il est comme un arbre planté près d'un courant d'eau, qui donne son fruit en sa saison, et dont le feuillage ne se flétrit point : tout ce qu'il fait lui réussit.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  // --- Bible de Jérusalem (BJ)
  {
    theme: "reussite",
    reference: "Philippiens 4:13",
    text: "Je puis tout en celui qui me rend fort.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "reussite",
    reference: "Josué 1:9",
    text: "Ne t'ai-je pas ordonné : Sois fort et courageux ? Ne tremble pas, ne crains pas, car Yahvé ton Dieu est avec toi partout où tu iras.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "reussite",
    reference: "Psaume 20:5",
    text: "Qu'il t'accorde selon ton cœur, qu'il mène à bien tous tes desseins !",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "reussite",
    reference: "Proverbes 16:3",
    text: "Remets à Yahvé tes œuvres, et tes projets se réaliseront.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "reussite",
    reference: "Psaume 1:3",
    text: "Il est comme un arbre planté près des ruisseaux, qui donne son fruit en sa saison et dont le feuillage ne se flétrit point ; tout ce qu'il fait réussit.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  // --- Bible du Semeur (BDS)
  {
    theme: "reussite",
    reference: "Philippiens 4:13",
    text: "Je peux tout par celui qui me fortifie.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "reussite",
    reference: "Josué 1:9",
    text: "Ne t'ai-je pas donné cet ordre : Fortifie-toi et prends courage ? Ne t'effraie pas, ne te laisse pas abattre, car moi, l'Éternel ton Dieu, je suis avec toi dans tout ce que tu entreprendras.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "reussite",
    reference: "Psaume 20:5",
    text: "Qu'il t'accorde ce que ton cœur désire et fasse réussir tous tes projets !",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "reussite",
    reference: "Proverbes 16:3",
    text: "Remets tes affaires à l'Éternel, et tes projets se réaliseront.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "reussite",
    reference: "Proverbes 10:22",
    text: "C'est la bénédiction de l'Éternel qui procure la richesse, et il ne la fait suivre d'aucun chagrin.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },

  /* ================================================================ */
  /*  8. GRATITUDE (gratitude)                                         */
  /* ================================================================ */
  // --- Louis Segond 1910 (LSG)
  {
    theme: "gratitude",
    reference: "Psaume 118:24",
    text: "C'est ici la journée que l'Éternel a faite : qu'elle soit pour nous un sujet d'allégresse et de joie !",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "gratitude",
    reference: "1 Thessaloniciens 5:18",
    text: "Rendez grâces en toutes choses, car c'est à votre égard la volonté de Dieu en Jésus-Christ.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "gratitude",
    reference: "Psaume 107:1",
    text: "Louez l'Éternel, car il est bon, car sa miséricorde dure à toujours !",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "gratitude",
    reference: "Colossiens 3:15",
    text: "Et que la paix de Christ, à laquelle vous avez été appelés pour former un seul corps, règne dans vos cœurs. Et soyez reconnaissants.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "gratitude",
    reference: "Psaume 100:4-5",
    text: "Entrez dans ses portes avec des louanges, dans ses parvis avec des cantiques ! Célébrez-le, bénissez son nom ! Car l'Éternel est bon ; sa bonté dure toujours, et sa fidélité de génération en génération.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  // --- Bible de Jérusalem (BJ)
  {
    theme: "gratitude",
    reference: "Psaume 118:24",
    text: "Voici le jour que fit Yahvé, fête pour nous et joie !",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "gratitude",
    reference: "1 Thessaloniciens 5:18",
    text: "En toute condition soyez dans l'action de grâces ; telle est en effet la volonté de Dieu pour vous dans le Christ Jésus.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "gratitude",
    reference: "Psaume 107:1",
    text: "Rendez grâce à Yahvé, car il est bon, car éternel est son amour !",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "gratitude",
    reference: "Psaume 100:4-5",
    text: "Entrez sous ses portiques en rendant grâce, dans ses parvis avec des louanges, rendez-lui grâce, bénissez son nom ! Car Yahvé est bon, éternel est son amour, sa fidélité traverse les âges.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  // --- Bible du Semeur (BDS)
  {
    theme: "gratitude",
    reference: "Psaume 118:24",
    text: "C'est ici le jour que l'Éternel a fait : vivons-le dans l'allégresse et la joie !",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "gratitude",
    reference: "1 Thessaloniciens 5:18",
    text: "Remerciez Dieu en toute circonstance : telle est pour vous la volonté que Dieu a exprimée en Jésus-Christ.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "gratitude",
    reference: "Psaume 107:1",
    text: "Célébrez l'Éternel, car il est bon, car son amour dure à toujours !",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "gratitude",
    reference: "Psaume 100:4-5",
    text: "Entrez dans ses portes avec reconnaissance ! Venez dans ses parvis avec des chants de louange ! Célébrez-le, bénissez son nom ! Car l'Éternel est bon et son amour dure à toujours, sa fidélité demeure d'âge en âge.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },

  /* ================================================================ */
  /*  9. FOI ET PERSÉVÉRANCE (foi)                                     */
  /* ================================================================ */
  // --- Louis Segond 1910 (LSG)
  {
    theme: "foi",
    reference: "Hébreux 11:1",
    text: "Or la foi est une ferme assurance des choses qu'on espère, une démonstration de celles qu'on ne voit pas.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "foi",
    reference: "Galates 6:9",
    text: "Ne nous lassons pas de faire le bien ; car nous moissonnerons au temps convenable, si nous ne nous relâchons pas.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "foi",
    reference: "2 Corinthiens 5:7",
    text: "Car nous marchons par la foi et non par la vue.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "foi",
    reference: "Philippiens 1:6",
    text: "Je suis persuadé que celui qui a commencé en vous cette bonne œuvre la rendra parfaite pour le jour de Jésus-Christ.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "foi",
    reference: "Marc 11:24",
    text: "C'est pourquoi je vous dis : Tout ce que vous demanderez en priant, croyez que vous l'avez reçu, et vous le verrez s'accomplir.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "foi",
    reference: "Josué 1:7",
    text: "Fortifie-toi seulement et aie bon courage, en agissant fidèlement selon toute la loi que Moïse, mon serviteur, t'a prescrite.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  // --- Bible de Jérusalem (BJ)
  {
    theme: "foi",
    reference: "Hébreux 11:1",
    text: "La foi est la garantie de ce qu'on espère, la preuve des réalités qu'on ne voit pas.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "foi",
    reference: "Galates 6:9",
    text: "Ne nous lassons point de faire le bien ; car, le moment venu, nous récolterons si nous ne faiblissons pas.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "foi",
    reference: "2 Corinthiens 5:7",
    text: "Car nous cheminons dans la foi, non dans la claire vision.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "foi",
    reference: "Philippiens 1:6",
    text: "J'en suis convaincu : celui qui a commencé en vous une bonne œuvre en poursuivra l'achèvement jusqu'au Jour du Christ Jésus.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  // --- Bible du Semeur (BDS)
  {
    theme: "foi",
    reference: "Hébreux 11:1",
    text: "La foi est une façon de posséder déjà ce qu'on espère, un moyen d'être sûr des réalités qu'on ne voit pas.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "foi",
    reference: "Galates 6:9",
    text: "Faisons le bien sans nous laisser décourager ; car si nous ne relâchons pas nos efforts, nous récolterons au bon moment.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "foi",
    reference: "2 Corinthiens 5:7",
    text: "Oui, nous marchons guidés par la foi, et non par la vue.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "foi",
    reference: "Philippiens 1:6",
    text: "Je suis certain que celui qui a commencé en vous cette bonne œuvre la poursuivra jusqu'à son accomplissement au jour de Jésus-Christ.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "foi",
    reference: "Marc 11:24",
    text: "C'est pourquoi je vous le déclare : tout ce que vous demandez dans vos prières, croyez que vous l'avez reçu et cela vous sera accordé.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },

  /* ================================================================ */
  /*  10. RENOUVEAU SPIRITUEL (renouveau)                              */
  /* ================================================================ */
  // --- Louis Segond 1910 (LSG)
  {
    theme: "renouveau",
    reference: "2 Corinthiens 5:17",
    text: "Si quelqu'un est en Christ, il est une nouvelle créature. Les choses anciennes sont passées ; voici, toutes choses sont devenues nouvelles.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "renouveau",
    reference: "Ézéchiel 36:26",
    text: "Je vous donnerai un cœur nouveau, et je mettrai en vous un esprit nouveau ; j'ôterai de votre corps le cœur de pierre, et je vous donnerai un cœur de chair.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "renouveau",
    reference: "Romains 12:2",
    text: "Ne vous conformez pas au siècle présent, mais soyez transformés par le renouvellement de l'intelligence, afin que vous discerniez quelle est la volonté de Dieu, ce qui est bon, agréable et parfait.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "renouveau",
    reference: "Psaume 51:12",
    text: "Ô Dieu ! crée en moi un cœur pur, renouvelle en moi un esprit bien disposé.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "renouveau",
    reference: "Apocalypse 21:5",
    text: "Et celui qui était assis sur le trône dit : Voici, je fais toutes choses nouvelles.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "renouveau",
    reference: "Lamentations 3:22-23",
    text: "Les bontés de l'Éternel ne sont pas épuisées, ses compassions ne sont pas à leur terme ; elles se renouvellent chaque matin. Oh ! que ta fidélité est grande !",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "renouveau",
    reference: "Ésaïe 43:19",
    text: "Voici, je vais faire une chose nouvelle, sur le point d'arriver : ne la connaîtrez-vous pas ?",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  // --- Bible de Jérusalem (BJ)
  {
    theme: "renouveau",
    reference: "2 Corinthiens 5:17",
    text: "Si donc quelqu'un est dans le Christ, c'est une créature nouvelle : l'être ancien a disparu, un être nouveau est là.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "renouveau",
    reference: "Ézéchiel 36:26",
    text: "Je vous donnerai un cœur nouveau, je mettrai en vous un esprit nouveau ; j'ôterai de votre chair le cœur de pierre et je vous donnerai un cœur de chair.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "renouveau",
    reference: "Romains 12:2",
    text: "Ne vous modelez pas sur le monde présent, mais que le renouvellement de votre jugement vous transforme et vous fasse discerner quelle est la volonté de Dieu, ce qui est bon, ce qui lui plaît, ce qui est parfait.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "renouveau",
    reference: "Psaume 51:12",
    text: "Crée en moi un cœur pur, ô mon Dieu, renouvelle et raffermis au fond de moi mon esprit.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "renouveau",
    reference: "Lamentations 3:22-23",
    text: "Les faveurs de Yahvé ne sont pas finies, ni ses compassions épuisées ; elles se renouvellent chaque matin, grande est ta fidélité !",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "renouveau",
    reference: "Ésaïe 43:19",
    text: "Voici que je fais une chose nouvelle : elle germe dès maintenant, ne la voyez-vous pas ?",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  // --- Bible du Semeur (BDS)
  {
    theme: "renouveau",
    reference: "2 Corinthiens 5:17",
    text: "Ainsi, si quelqu'un est uni à Christ, il est une nouvelle créature : ce qui est ancien a disparu, voici : ce qui est nouveau est déjà là.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "renouveau",
    reference: "Ézéchiel 36:26",
    text: "Je vous donnerai un cœur nouveau et je mettrai en vous un esprit nouveau : j'ôterai de votre corps le cœur de pierre et je vous donnerai un cœur de chair.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "renouveau",
    reference: "Romains 12:2",
    text: "Ne vous laissez pas façonner par le monde actuel, mais soyez transformés par le renouvellement de votre pensée, afin de discerner la volonté de Dieu : ce qui est bon, agréable et parfait.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "renouveau",
    reference: "Lamentations 3:22-23",
    text: "Non, les bontés de l'Éternel ne sont pas épuisées, et ses compassions ne sont pas à leur terme : elles se renouvellent chaque matin. Que ta fidélité est grande !",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "renouveau",
    reference: "Apocalypse 21:5",
    text: "Celui qui siège sur le trône déclara : « Voici : je fais toutes choses nouvelles. »",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },

  /* ================================================================ */
  /*  11. BÉNÉDICTION FAMILIALE (famille)                              */
  /* ================================================================ */
  // --- Louis Segond 1910 (LSG)
  {
    theme: "famille",
    reference: "Josué 24:15",
    text: "Moi et ma maison, nous servirons l'Éternel.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "famille",
    reference: "Psaume 128:1-3",
    text: "Heureux tout homme qui craint l'Éternel, qui marche dans ses voies ! Ta femme est comme une vigne féconde dans l'intérieur de ta maison ; tes fils sont comme des plants d'olivier autour de ta table.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "famille",
    reference: "Proverbes 22:6",
    text: "Instruis l'enfant selon la voie qu'il doit suivre ; et quand il sera vieux, il ne s'en détournera pas.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "famille",
    reference: "Psaume 115:14",
    text: "Que l'Éternel vous augmente, vous et vos enfants !",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "famille",
    reference: "Actes 16:31",
    text: "Crois au Seigneur Jésus, et tu seras sauvé, toi et ta famille.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  {
    theme: "famille",
    reference: "Proverbes 3:33",
    text: "La malédiction de l'Éternel est dans la maison du méchant, mais il bénit la demeure des justes.",
    translation: DEFAULT_TRANSLATION,
    license: DEFAULT_LICENSE,
  },
  // --- Bible de Jérusalem (BJ)
  {
    theme: "famille",
    reference: "Josué 24:15",
    text: "Moi et ma maison, nous voulons servir Yahvé !",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "famille",
    reference: "Psaume 128:1-3",
    text: "Heureux quiconque craint Yahvé et marche en ses voies ! Ton épouse : une vigne fructueuse au cœur de ta maison ; tes fils : des plants d'olivier à l'entour de la table.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "famille",
    reference: "Proverbes 22:6",
    text: "Donne au jeune homme de bonnes habitudes dès le départ : même âgé, il ne s'en écartera pas.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "famille",
    reference: "Psaume 115:14",
    text: "Que Yahvé vous multiplie, vous et vos enfants !",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  {
    theme: "famille",
    reference: "Actes 16:31",
    text: "Crois au Seigneur Jésus, et tu seras sauvé, toi et ta famille.",
    translation: BJ_TRANSLATION,
    license: BJ_LICENSE,
  },
  // --- Bible du Semeur (BDS)
  {
    theme: "famille",
    reference: "Josué 24:15",
    text: "Moi et ma famille, nous servirons l'Éternel.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "famille",
    reference: "Psaume 128:1-3",
    text: "Heureux est tout homme qui craint l'Éternel et qui suit les voies qu'il a tracées ! Ton épouse sera dans ta maison comme une vigne féconde, et tes enfants entourant ta table seront comme de jeunes oliviers.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "famille",
    reference: "Proverbes 22:6",
    text: "Donne de bonnes habitudes à l'enfant dès l'entrée de sa vie : même lorsqu'il sera devenu vieux, il ne s'en écartera pas.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "famille",
    reference: "Psaume 115:14",
    text: "Que l'Éternel vous accorde une descendance nombreuse, à vous et à vos enfants !",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
  {
    theme: "famille",
    reference: "Proverbes 3:33",
    text: "La malédiction de l'Éternel pèse sur la maison du méchant, mais il bénit la demeure des justes.",
    translation: BDS_TRANSLATION,
    license: BDS_LICENSE,
  },
];
