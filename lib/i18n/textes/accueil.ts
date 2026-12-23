/**
 * Textes de la page d'accueil, par langue. La version anglaise a le même type que la version française : un texte
 * oublié ne compile pas, et tests/unit/langues.test.ts vérifie qu'aucun n'est vide et que les listes ont la même
 * longueur. Traduction à relire par BENEX ATHLETIC avant de publier l'anglais (docs/a-confirmer.md).
 */
import { PRIX_ABONNEMENT_HT_CENTS } from '@/lib/domain/taxes';
import type { Locale } from '@/lib/i18n/locales';

/** Prix hors taxes du coaching : 35. Une seule source, lib/domain/taxes.ts. */
const prix = PRIX_ABONNEMENT_HT_CENTS / 100;

const fr = {
  lead: "Un coaching humain et personnalisé en course à pied, avec des cours, des outils et un journal d'entraînement. Ce qui est prêt est indiqué. Ce qui ne l'est pas aussi.",
  prix: `Coaching humain : ${prix} $ CA par mois, avant taxes.`,
  paiementCoupe: "Le paiement n'est pas encore activé : le site ne prend aucune commande.",
  voirCoaching: 'Voir le coaching',
  commencer: 'Commencer par les cours',
  seance: {
    description: "Exemple d'une séance en trois parties",
    exemple: 'Exemple',
    titre: 'Une séance',
    parties: ['Échauffement', 'Corps de séance', 'Retour au calme'],
  },
  semaine: {
    kicker: 'Exemple',
    titre: 'À quoi ressemble une semaine',
    lead: "Une structure donnée en exemple, à valider par un entraîneur. Avec un coach, les séances, les volumes et les jours se décident ensemble, d'après votre profil et votre journal.",
    objectif: 'Objectif',
    jours: ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'],
    repos: 'Repos',
    objectifs: [
      {
        nom: '5 km',
        accent: 'Vitesse, économie de course et régularité.',
        seances: [
          'Repos',
          'Fractionné court',
          'Repos',
          'Endurance facile',
          'Repos',
          'Allure 5 km',
          'Sortie longue facile',
        ],
      },
      {
        nom: '10 km',
        accent: "Seuil, tenue d'allure et progression maîtrisée.",
        seances: ['Repos', 'Seuil', 'Repos', 'Endurance facile', 'Repos', 'Répétitions de 1 000 m', 'Sortie longue'],
      },
      {
        nom: 'Semi-marathon',
        accent: "Endurance, résistance musculaire et gestion de l'effort.",
        seances: [
          'Repos',
          'Répétitions au seuil',
          'Footing de récupération',
          'Repos',
          'Allure semi-marathon',
          'Repos',
          'Sortie longue progressive',
        ],
      },
      {
        nom: 'Marathon',
        accent: "Volume structuré, économie à l'allure visée et récupération.",
        seances: [
          'Repos',
          'Seuil',
          'Endurance facile',
          'Repos',
          'Allure marathon',
          'Footing de récupération',
          'Sortie longue',
        ],
      },
    ],
  },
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
      'Coaching humain, journal et suivi avec un coach : en aperçu, paiement non activé',
      'Clubs, challenges et événements : en aperçu, pas encore ouverts au public',
      "Stages et réseau de professionnels : aucun n'est encore publié",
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
  lead: "Personal, human running coaching, with lessons, tools and a training log. What's ready is labelled. So is what isn't.",
  prix: `Human coaching: CA$${prix} per month, before tax.`,
  paiementCoupe: 'Payment is not enabled yet: the site takes no orders.',
  voirCoaching: 'See the coaching',
  commencer: 'Start with the lessons',
  seance: {
    description: 'Sample session in three parts',
    exemple: 'Sample',
    titre: 'One session',
    parties: ['Warm-up', 'Main set', 'Cool-down'],
  },
  semaine: {
    kicker: 'Sample',
    titre: 'What a week looks like',
    lead: 'A sample structure, to be validated by a coach. With a coach, sessions, volumes and days are decided together, from your profile and your log.',
    objectif: 'Goal',
    jours: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    repos: 'Rest',
    objectifs: [
      {
        nom: '5K',
        accent: 'Speed, running economy and consistency.',
        seances: ['Rest', 'Short intervals', 'Rest', 'Easy endurance', 'Rest', '5K pace', 'Easy long run'],
      },
      {
        nom: '10K',
        accent: 'Threshold, holding pace and steady progress.',
        seances: ['Rest', 'Threshold', 'Rest', 'Easy endurance', 'Rest', '1,000 m repeats', 'Long run'],
      },
      {
        nom: 'Half marathon',
        accent: 'Endurance, muscular resistance and effort control.',
        seances: [
          'Rest',
          'Threshold repeats',
          'Recovery run',
          'Rest',
          'Half marathon pace',
          'Rest',
          'Progressive long run',
        ],
      },
      {
        nom: 'Marathon',
        accent: 'Structured volume, economy at goal pace and recovery.',
        seances: ['Rest', 'Threshold', 'Easy endurance', 'Rest', 'Marathon pace', 'Recovery run', 'Long run'],
      },
    ],
  },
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
      'Human coaching, training log and follow-up with a coach: in preview, payment not enabled',
      'Clubs, challenges and events: in preview, not yet open to the public',
      'Training camps and professional network: none published yet',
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
