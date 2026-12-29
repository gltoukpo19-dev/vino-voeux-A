/**
 * Banque de versets bibliques — VINO Vœux
 *
 * Traduction utilisée par défaut : Louis Segond 1910 (LSG), tombée dans le
 * DOMAINE PUBLIC. Les conditions d'utilisation autorisent donc librement la
 * reproduction, l'intégration et la distribution des textes dans l'application,
 * y compris à des fins commerciales, sans demande d'autorisation ni redevance.
 *
 * Si l'administrateur souhaite ajouter une autre traduction (Segond 21, Bible
 * du Semeur, TOB, Français courant, etc.), il doit vérifier la licence de cette
 * traduction et renseigner le champ « licence » du verset : la majorité de ces
 * versions récentes sont protégées par des droits d'auteur et nécessitent une
 * autorisation écrite de l'éditeur ( Alliance biblique française, Société
 * biblique de Genève, Excelsis, etc.).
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

export type SeedVerse = {
  theme: string;
  reference: string;
  text: string;
};

export const DEFAULT_TRANSLATION = "Louis Segond 1910";
export const DEFAULT_LICENSE =
  "Domaine public — Louis Segond 1910, reproduction et intégration libres";

export const VERSE_SEED: SeedVerse[] = [
  /* ---------------- Espérance ---------------- */
  {
    theme: "esperance",
    reference: "Jérémie 29:11",
    text: "Car je connais les projets que j'ai formés sur vous, dit l'Éternel, projets de paix et non de malheur, afin de vous donner un avenir et de l'espérance.",
  },
  {
    theme: "esperance",
    reference: "Romains 15:13",
    text: "Que le Dieu de l'espérance vous remplisse de toute joie et de toute paix dans la foi, pour que vous abondiez en espérance, par la puissance du Saint-Esprit !",
  },
  {
    theme: "esperance",
    reference: "Psaume 42:6",
    text: "Pourquoi t'abats-tu, mon âme, et gémis-tu au dedans de moi ? Espère en Dieu, car je le louerai encore ; il est mon salut et mon Dieu.",
  },
  {
    theme: "esperance",
    reference: "Ésaïe 40:31",
    text: "Mais ceux qui se confient en l'Éternel renouvellent leur force. Ils prennent le vol comme les aigles ; ils courent, et ne se lassent point, ils marchent, et ne se fatiguent point.",
  },
  {
    theme: "esperance",
    reference: "1 Pierre 1:3",
    text: "Béni soit Dieu, le Père de notre Seigneur Jésus-Christ, qui, selon sa grande miséricorde, nous a régénérés, pour une espérance vivante, par la résurrection de Jésus-Christ d'entre les morts.",
  },
  {
    theme: "esperance",
    reference: "Hébreux 6:19",
    text: "Cette espérance, nous la possédons comme une ancre de l'âme, sûre et solide.",
  },

  /* ---------------- Paix ---------------- */
  {
    theme: "paix",
    reference: "Jean 14:27",
    text: "Je vous laisse la paix, je vous donne ma paix. Je ne vous donne pas comme le monde donne. Que votre cœur ne se trouble point, et ne s'alarme point.",
  },
  {
    theme: "paix",
    reference: "Philippiens 4:7",
    text: "Et la paix de Dieu, qui surpasse toute intelligence, gardera vos cœurs et vos pensées en Jésus-Christ.",
  },
  {
    theme: "paix",
    reference: "Nombres 6:26",
    text: "Que l'Éternel tourne sa face vers toi, et qu'il te donne la paix !",
  },
  {
    theme: "paix",
    reference: "Ésaïe 26:3",
    text: "À celui qui est ferme dans ses sentiments tu assures la paix, la paix, parce qu'il se confie en toi.",
  },
  {
    theme: "paix",
    reference: "2 Thessaloniciens 3:16",
    text: "Que le Seigneur de la paix vous donne lui-même la paix en tout temps, de toute manière ! Que le Seigneur soit avec vous tous !",
  },
  {
    theme: "paix",
    reference: "Psaume 29:11",
    text: "L'Éternel donne la force à son peuple ; l'Éternel bénit son peuple et le rend heureux.",
  },

  /* ---------------- Amour ---------------- */
  {
    theme: "amour",
    reference: "1 Corinthiens 13:13",
    text: "Maintenant donc ces trois choses demeurent : la foi, l'espérance, la charité ; mais la plus grande de ces choses, c'est la charité.",
  },
  {
    theme: "amour",
    reference: "1 Jean 4:19",
    text: "Pour nous, nous l'aimons, parce qu'il nous a aimés le premier.",
  },
  {
    theme: "amour",
    reference: "Jérémie 31:3",
    text: "Je t'aime d'un amour éternel ; c'est pourquoi je te conserve ma bonté.",
  },
  {
    theme: "amour",
    reference: "Romains 8:38-39",
    text: "Car j'ai l'assurance que ni la mort ni la vie, ni les anges ni les dominations, ni les choses présentes ni les choses à venir, ni les puissances, ni la hauteur, ni la profondeur, ni aucune autre créature ne pourra nous séparer de l'amour de Dieu manifesté en Jésus-Christ notre Seigneur.",
  },
  {
    theme: "amour",
    reference: "1 Pierre 4:8",
    text: "Avant tout, ayez les uns pour les autres une ardente charité, car la charité couvre une multitude de péchés.",
  },
  {
    theme: "amour",
    reference: "1 Jean 4:7",
    text: "Bien-aimés, aimons-nous les uns les autres ; car l'amour est de Dieu, et quiconque aime est né de Dieu et connaît Dieu.",
  },

  /* ---------------- Protection divine ---------------- */
  {
    theme: "protection",
    reference: "Psaume 91:11",
    text: "Car il ordonnera à ses anges de te garder dans toutes tes voies.",
  },
  {
    theme: "protection",
    reference: "Psaume 121:7-8",
    text: "L'Éternel te gardera de tout mal, il gardera ton âme ; l'Éternel gardera ton départ et ton arrivée, dès maintenant et à jamais.",
  },
  {
    theme: "protection",
    reference: "Ésaïe 41:10",
    text: "Ne crains rien, car je suis avec toi ; ne promène pas des regards inquiets, car je suis ton Dieu ; je te fortifie, je viens à ton secours, je te soutiens de ma droite triomphante.",
  },
  {
    theme: "protection",
    reference: "Proverbes 18:10",
    text: "Le nom de l'Éternel est une tour forte ; le juste s'y réfugie et se trouve en sûreté.",
  },
  {
    theme: "protection",
    reference: "Psaume 46:2",
    text: "Dieu est pour nous un refuge et un appui, un secours qui ne manque jamais dans la détresse.",
  },
  {
    theme: "protection",
    reference: "Psaume 91:1",
    text: "Celui qui demeure sous l'abri du Très-Haut repose à l'ombre du Tout-Puissant.",
  },

  /* ---------------- Santé et réconfort ---------------- */
  {
    theme: "sante",
    reference: "Jérémie 30:17",
    text: "Car je te rétablirai, je te guérirai de tes plaies, dit l'Éternel.",
  },
  {
    theme: "sante",
    reference: "Psaume 103:2-3",
    text: "Mon âme, bénis l'Éternel, et n'oublie aucun de ses bienfaits ! C'est lui qui pardonne toutes tes iniquités, qui guérit toutes tes maladies.",
  },
  {
    theme: "sante",
    reference: "Ésaïe 40:29",
    text: "Il donne de la force à celui qui est fatigué, et il augmente la vigueur de celui qui tombe en défaillance.",
  },
  {
    theme: "sante",
    reference: "Matthieu 11:28",
    text: "Venez à moi, vous tous qui êtes fatigués et chargés, et je vous donnerai du repos.",
  },
  {
    theme: "sante",
    reference: "3 Jean 1:2",
    text: "Bien-aimé, je souhaite que tu prospères à tous égards et sois en bonne santé, comme prospère l'état de ton âme.",
  },
  {
    theme: "sante",
    reference: "Psaume 34:19",
    text: "L'Éternel est près de ceux qui ont le cœur brisé, et il sauve ceux qui ont l'esprit dans l'abattement.",
  },
  {
    theme: "sante",
    reference: "Exode 15:26",
    text: "Je suis l'Éternel, qui te guérit.",
  },

  /* ---------------- Sagesse ---------------- */
  {
    theme: "sagesse",
    reference: "Proverbes 3:5-6",
    text: "Confie-toi en l'Éternel de tout ton cœur, et ne t'appuie pas sur ta sagesse ; reconnais-le dans toutes tes voies, et il aplanira tes sentiers.",
  },
  {
    theme: "sagesse",
    reference: "Jacques 1:5",
    text: "Si quelqu'un d'entre vous manque de sagesse, qu'il la demande à Dieu, qui donne à tous simplement et sans reproche, et elle lui sera donnée.",
  },
  {
    theme: "sagesse",
    reference: "Psaume 119:105",
    text: "Ta parole est une lampe à mes pieds, et une lumière sur mon sentier.",
  },
  {
    theme: "sagesse",
    reference: "Proverbes 2:6",
    text: "Car l'Éternel donne la sagesse ; de sa bouche sortent la connaissance et l'intelligence.",
  },
  {
    theme: "sagesse",
    reference: "Colossiens 3:16",
    text: "Que la parole de Christ habite parmi vous abondamment ; instruisez-vous et exhortez-vous les uns les autres en toute sagesse.",
  },

  /* ---------------- Réussite dans les projets ---------------- */
  {
    theme: "reussite",
    reference: "Philippiens 4:13",
    text: "Je puis tout par celui qui me fortifie.",
  },
  {
    theme: "reussite",
    reference: "Josué 1:9",
    text: "Ne t'ai-je pas donné cet ordre : Fortifie-toi et prends courage ? Ne t'effraie point et ne t'épouvante point, car l'Éternel, ton Dieu, est avec toi dans tout ce que tu entreprendras.",
  },
  {
    theme: "reussite",
    reference: "Psaume 20:5",
    text: "Qu'il te donne ce que ton cœur désire, et qu'il accomplisse tous tes desseins !",
  },
  {
    theme: "reussite",
    reference: "Proverbes 16:3",
    text: "Recommande à l'Éternel tes œuvres, et tes projets réussiront.",
  },
  {
    theme: "reussite",
    reference: "Proverbes 10:22",
    text: "C'est la bénédiction de l'Éternel qui enrichit, et il ne la fait suivre d'aucun chagrin.",
  },
  {
    theme: "reussite",
    reference: "Psaume 1:3",
    text: "Il est comme un arbre planté près d'un courant d'eau, qui donne son fruit en sa saison, et dont le feuillage ne se flétrit point : tout ce qu'il fait lui réussit.",
  },

  /* ---------------- Gratitude ---------------- */
  {
    theme: "gratitude",
    reference: "Psaume 118:24",
    text: "C'est ici la journée que l'Éternel a faite : qu'elle soit pour nous un sujet d'allégresse et de joie !",
  },
  {
    theme: "gratitude",
    reference: "1 Thessaloniciens 5:18",
    text: "Rendez grâces en toutes choses, car c'est à votre égard la volonté de Dieu en Jésus-Christ.",
  },
  {
    theme: "gratitude",
    reference: "Psaume 107:1",
    text: "Louez l'Éternel, car il est bon, car sa miséricorde dure à toujours !",
  },
  {
    theme: "gratitude",
    reference: "Colossiens 3:15",
    text: "Et que la paix de Christ, à laquelle vous avez été appelés pour former un seul corps, règne dans vos cœurs. Et soyez reconnaissants.",
  },
  {
    theme: "gratitude",
    reference: "Psaume 100:4-5",
    text: "Entrez dans ses portes avec des louanges, dans ses parvis avec des cantiques ! Célébrez-le, bénissez son nom ! Car l'Éternel est bon ; sa bonté dure toujours, et sa fidélité de génération en génération.",
  },

  /* ---------------- Foi et persévérance ---------------- */
  {
    theme: "foi",
    reference: "Hébreux 11:1",
    text: "Or la foi est une ferme assurance des choses qu'on espère, une démonstration de celles qu'on ne voit pas.",
  },
  {
    theme: "foi",
    reference: "Galates 6:9",
    text: "Ne nous lassons pas de faire le bien ; car nous moissonnerons au temps convenable, si nous ne nous relâchons pas.",
  },
  {
    theme: "foi",
    reference: "2 Corinthiens 5:7",
    text: "Car nous marchons par la foi et non par la vue.",
  },
  {
    theme: "foi",
    reference: "Philippiens 1:6",
    text: "Je suis persuadé que celui qui a commencé en vous cette bonne œuvre la rendra parfaite pour le jour de Jésus-Christ.",
  },
  {
    theme: "foi",
    reference: "Marc 11:24",
    text: "C'est pourquoi je vous dis : Tout ce que vous demanderez en priant, croyez que vous l'avez reçu, et vous le verrez s'accomplir.",
  },
  {
    theme: "foi",
    reference: "Josué 1:7",
    text: "Fortifie-toi seulement et aie bon courage, en agissant fidèlement selon toute la loi que Moïse, mon serviteur, t'a prescrite.",
  },

  /* ---------------- Renouveau spirituel ---------------- */
  {
    theme: "renouveau",
    reference: "2 Corinthiens 5:17",
    text: "Si quelqu'un est en Christ, il est une nouvelle créature. Les choses anciennes sont passées ; voici, toutes choses sont devenues nouvelles.",
  },
  {
    theme: "renouveau",
    reference: "Ézéchiel 36:26",
    text: "Je vous donnerai un cœur nouveau, et je mettrai en vous un esprit nouveau ; j'ôterai de votre corps le cœur de pierre, et je vous donnerai un cœur de chair.",
  },
  {
    theme: "renouveau",
    reference: "Romains 12:2",
    text: "Ne vous conformez pas au siècle présent, mais soyez transformés par le renouvellement de l'intelligence, afin que vous discerniez quelle est la volonté de Dieu, ce qui est bon, agréable et parfait.",
  },
  {
    theme: "renouveau",
    reference: "Psaume 51:12",
    text: "Ô Dieu ! crée en moi un cœur pur, renouvelle en moi un esprit bien disposé.",
  },
  {
    theme: "renouveau",
    reference: "Apocalypse 21:5",
    text: "Et celui qui était assis sur le trône dit : Voici, je fais toutes choses nouvelles.",
  },
  {
    theme: "renouveau",
    reference: "Lamentations 3:22-23",
    text: "Les bontés de l'Éternel ne sont pas épuisées, ses compassions ne sont pas à leur terme ; elles se renouvellent chaque matin. Oh ! que ta fidélité est grande !",
  },
  {
    theme: "renouveau",
    reference: "Ésaïe 43:19",
    text: "Voici, je vais faire une chose nouvelle, sur le point d'arriver : ne la connaîtrez-vous pas ?",
  },

  /* ---------------- Bénédiction familiale ---------------- */
  {
    theme: "famille",
    reference: "Josué 24:15",
    text: "Moi et ma maison, nous servirons l'Éternel.",
  },
  {
    theme: "famille",
    reference: "Psaume 128:1-3",
    text: "Heureux tout homme qui craint l'Éternel, qui marche dans ses voies ! Ta femme est comme une vigne féconde dans l'intérieur de ta maison ; tes fils sont comme des plants d'olivier autour de ta table.",
  },
  {
    theme: "famille",
    reference: "Proverbes 22:6",
    text: "Instruis l'enfant selon la voie qu'il doit suivre ; et quand il sera vieux, il ne s'en détournera pas.",
  },
  {
    theme: "famille",
    reference: "Psaume 115:14",
    text: "Que l'Éternel vous augmente, vous et vos enfants !",
  },
  {
    theme: "famille",
    reference: "Actes 16:31",
    text: "Crois au Seigneur Jésus, et tu seras sauvé, toi et ta famille.",
  },
  {
    theme: "famille",
    reference: "Proverbes 3:33",
    text: "La malédiction de l'Éternel est dans la maison du méchant, mais il bénit la demeure des justes.",
  },
];
