/**
 * Textes de la page d'accueil, par langue. La version anglaise a le même type que la version française : un texte
 * oublié ne compile pas, et tests/unit/langues.test.ts vérifie qu'aucun n'est vide et que les listes ont la même
 * longueur. Traduction à relire par BENEX ATHLETIC avant de publier l'anglais (docs/a-confirmer.md).
 */
import type { Locale } from '@/lib/i18n/locales';

const fr = {
  kicker: "Piste · route · trail · Montréal, en français d'abord",
  titre: 'Apprendre à courir mieux.',
  lead: "Cours, vidéos, plans d'exemple, outils de calcul et repères santé pour la course à pied. Ce qui est prêt est indiqué. Ce qui ne l'est pas aussi.",
  commencer: 'Commencer par les cours',
  essayer: 'Essayer un outil',
  espaces: 'Les huit espaces',
  etat: {
    kicker: 'État du site',
    titre: "Ce qui est prêt, ce qui ne l'est pas",
    disponible: "Disponible aujourd'hui",
    disponibles: [
      'Six fiches de cours écrites',
      "Une section santé d'information générale",
      'Quatre outils : chronomètre, intervalles, allure, import de sortie',
      "Un générateur de plan d'exemple, à valider par un entraîneur",
    ],
    preparation: 'En préparation',
    enPreparation: [
      "Vidéos BENEX ATHLETIC : à produire, aucune n'est publiée",
      'Comptes membres et profils : en aperçu, pas encore ouverts au public',
      'Partage de sorties et communauté : en aperçu, pas encore ouverts au public',
      'Coaching humain à 35 $ CA par mois, avant taxes : paiement non activé',
      'Connexions directes aux montres : non ouvertes',
      'Version anglaise : en préparation',
    ],
  },
  rubriques: {
    titre: 'Rubriques',
    cartes: [
      {
        href: '/apprendre',
        titre: 'Apprendre',
        texte: 'Cours, méthodes et vidéothèque, du plus simple au plus technique.',
      },
      {
        href: '/entrainement',
        titre: "S'entraîner",
        texte: "Un générateur de plan d'exemple et des outils de calcul.",
      },
      {
        href: '/sante',
        titre: 'Santé du coureur',
        texte: 'Prévention, récupération, mobilité et renforcement : des repères, pas un diagnostic.',
      },
      {
        href: '/communaute',
        titre: 'Communauté',
        texte: 'Une sortie gratuite à Montréal, à confirmer. Le reste arrive progressivement.',
      },
    ],
  },
  coach: {
    titre: 'Athlète et coach',
    texte:
      'Alexandre Ben Amor, athlète et coach, est derrière ces contenus. Son parcours et son palmarès sont présentés avec précaution sur sa page.',
    lien: "Lire la page de l'athlète et coach",
  },
};

export type TextesAccueil = typeof fr;

const en: TextesAccueil = {
  kicker: 'Track · road · trail · Montréal, French first',
  titre: 'Learn to run better.',
  lead: "Lessons, videos, sample plans, calculators and health guidance for running. What's ready is labelled. So is what isn't.",
  commencer: 'Start with the lessons',
  essayer: 'Try a tool',
  espaces: 'The eight spaces',
  etat: {
    kicker: 'Site status',
    titre: "What's ready, what isn't",
    disponible: 'Available today',
    disponibles: [
      'Six written lessons',
      'A health section with general information',
      'Four tools: stopwatch, intervals, pace, run import',
      'A sample plan generator, to be validated by a coach',
    ],
    preparation: 'In preparation',
    enPreparation: [
      'BENEX ATHLETIC videos: to be produced, none published yet',
      'Member accounts and profiles: in preview, not yet open to the public',
      'Run sharing and community: in preview, not yet open to the public',
      'Human coaching at CA$35 per month before tax: payment not enabled',
      'Direct watch connections: not open',
      'English version: in progress; links to pages still in French are marked FR',
    ],
  },
  rubriques: {
    titre: 'Sections',
    cartes: [
      {
        href: '/apprendre',
        titre: 'Learn',
        texte: 'Lessons, methods and a video library, from the basics to the technical.',
      },
      {
        href: '/entrainement',
        titre: 'Train',
        texte: 'A sample plan generator and calculators.',
      },
      {
        href: '/sante',
        titre: 'Runner health',
        texte: 'Prevention, recovery, mobility and strength: guidance, not a diagnosis.',
      },
      {
        href: '/communaute',
        titre: 'Community',
        texte: 'A free group run in Montréal, to be confirmed. The rest will come gradually.',
      },
    ],
  },
  coach: {
    titre: 'Athlete and coach',
    texte:
      "Alexandre Ben Amor, athlete and coach, is behind this content. The athlete and coach page presents Alexandre's background and results with care.",
    lien: 'Read the athlete and coach page',
  },
};

export const textesAccueil: Record<Locale, TextesAccueil> = { fr, en };
