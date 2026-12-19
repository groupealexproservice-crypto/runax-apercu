/**
 * Textes de la page d'accueil, par langue. La version anglaise a le même type que la version française : un texte
 * oublié ne compile pas, et tests/unit/langues.test.ts vérifie qu'aucun n'est vide et que les listes ont la même
 * longueur. Traduction à relire par BENEX ATHLETIC avant de publier l'anglais (docs/a-confirmer.md).
 */
import type { Locale } from '@/lib/i18n/locales';

const fr = {
  kicker: 'BENEX ATHLETIC · THE COMPLETE RUNNING ECOSYSTEM',
  titre: 'Train smarter. Run stronger. Go further.',
  lead: 'Un coaching humain et personnalisé en course à pied, structuré par un athlète international. 35 CAD / mois.',
  commencer: 'Commencer le coaching',
  essayer: "Découvrir l'approche",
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
      "Athlète international de 3 000 m steeple et entraîneur de course à pied depuis 2015. Une approche forgée sur la piste, fondée sur la régularité, la maîtrise de l'allure et la longévité.",
    lien: "Lire la page de l'athlète et coach",
  },
  approche: {
    titre: "L'exigence de la piste. La clarté d'un vrai suivi.",
    texte:
      "Progresser en course à pied ne repose ni sur le hasard ni sur un plan générique. BENEX ATHLETIC rassemble la rigueur de l'entraînement de haut niveau et l'accompagnement humain, pour chaque coureur qui veut durer et franchir un cap.",
    offreTitre: "Un plan qui s'adapte à vous. Un coach qui vous répond.",
    offre: ['Sur mesure, route ou piste', 'Suivi humain direct', 'Tarif unique, 35 CAD / mois, taxes en sus'],
    rejoindre: 'Rejoindre le coaching',
    athlete:
      "Athlète international de 3 000 m steeple et entraîneur de course à pied depuis 2015. Une approche forgée sur la piste, fondée sur la régularité, la maîtrise de l'allure et la longévité.",
    piliers: [
      { titre: '01 · Structurer', texte: 'La semaine part de ce qui est noté dans le journal.' },
      { titre: '02 · Ajuster', texte: 'Seul le coach change un programme publié.' },
      { titre: '03 · Durer', texte: 'La charge est une somme. Rien n’est complété à la place d’une séance.' },
    ],
    cloture: 'Prêt à courir avec méthode ?',
    prix: '35 CAD / mois',
    demarrer: 'Démarrer maintenant',
  },
};

export type TextesAccueil = typeof fr;

const en: TextesAccueil = {
  kicker: 'BENEX ATHLETIC · THE COMPLETE RUNNING ECOSYSTEM',
  titre: 'Train smarter. Run stronger. Go further.',
  lead: 'Personalized human running coaching, built by an international athlete. 35 CAD / month.',
  commencer: 'Start coaching',
  essayer: 'Explore the approach',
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
      'International 3,000m steeplechase athlete and running coach since 2015. A track-forged method built on consistency, pacing, and longevity.',
    lien: 'Read the athlete and coach page',
  },
  approche: {
    titre: 'Track discipline. Real human guidance.',
    texte:
      'Progress in running is never accidental, and never generic. BENEX ATHLETIC brings high-level training rigor together with real human coaching, for runners who want to last and move forward.',
    offreTitre: 'A plan built around you. A coach who actually listens.',
    offre: ['Tailored to road or track', 'Direct human follow-up', 'One price, 35 CAD / month, taxes extra'],
    rejoindre: 'Join coaching',
    athlete:
      'International 3,000m steeplechase athlete and running coach since 2015. A track-forged method built on consistency, pacing, and longevity.',
    piliers: [
      { titre: '01 · Structure', texte: 'The week follows what you actually logged.' },
      { titre: '02 · Adapt', texte: 'Only the coach changes a published plan.' },
      { titre: '03 · Endure', texte: 'Load is a sum of real sessions. Nothing is filled in.' },
    ],
    cloture: 'Ready to train with purpose?',
    prix: '35 CAD / month',
    demarrer: 'Get started',
  },
};

export const textesAccueil: Record<Locale, TextesAccueil> = { fr, en };
