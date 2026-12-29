/**
 * Textes de la page d'accueil, par langue. La version anglaise a le même type que la version française : un texte
 * oublié ne compile pas, et tests/unit/langues.test.ts vérifie qu'aucun n'est vide et que les listes ont la même
 * longueur. Traduction à relire avant de publier l'anglais (docs/a-confirmer.md).
 */
import { prixMensuel } from '@/lib/domain/taxes';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { textesParLangue } from '@/lib/i18n/typographie';
import type { CleEspaceMembre } from '@/lib/navigation-membre';

const fr = {
  description:
    "Plan d'exemple, journal, analyse et communauté de course à pied dans un compte gratuit. Cours et outils ouverts à tous. Né à Montréal.",
  lead: 'Un compte gratuit réunit votre plan, vos sorties, votre analyse et la communauté. Votre journal reste privé tant que vous ne partagez rien.',
  creerCompte: 'Créer mon compte',
  ouvrirEspace: 'Ouvrir mon espace',
  sansCompte: 'Lire les cours sans compte',
  prix: `Coaching humain : ${prixMensuel('fr')} CA par mois, avant taxes.`,
  paiementCoupe: "Le paiement n'est pas encore activé : le site ne prend aucune commande.",
  espaces: {
    titre: 'Cinq espaces, un seul compte',
    lead: "Ce qui s'ouvre une fois connecté. Les aperçus reprennent les vrais écrans, avec des données fictives.",
    /** Sous le téléphone du haut de page : rien n'y vient d'une vraie personne. */
    exemple: "Écran d'exemple, données fictives",
    /** À la place du pseudo, dans l'aperçu d'une sortie partagée. */
    pseudo: 'votre-pseudo',
    /** Une phrase par espace du menu des membres (lib/navigation-membre.ts). */
    textes: {
      aujourdhui:
        "La semaine en cours, la séance du jour et ce qu'il reste à faire. Au premier jour, il vous guide en trois étapes.",
      entrainement:
        "Un plan d'exemple d'après votre objectif et vos jours libres, à placer dans votre calendrier. Un entraîneur doit le valider.",
      activites: 'Chaque sortie, notée à la main ou lue dans un fichier GPX, TCX ou FIT. Elle est privée au départ.',
      analyse:
        'Vos kilomètres, votre charge et vos records, calculés sur votre journal. Ce qui manque est dit, jamais deviné.',
      communaute: 'Les sorties que leurs auteurs choisissent de partager, les clubs et les challenges.',
    } satisfies Record<CleEspaceMembre, string>,
    huitEspaces: `Coachs, académie, stages : les huit espaces de ${MARQUE}`,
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
    titre: "Ce qui est ouvert, ce qui ne l'est pas",
    ouvert: 'Ouvert',
    ouverts: [
      "Compte membre gratuit : plan d'exemple, journal, analyse et communauté.",
      "Sans compte : six fiches de cours et une section santé d'information générale.",
      'Sans compte : cinq outils, le chronomètre, les intervalles, les allures, les étiquettes et l’import de sortie.',
      'Vos données : les exporter ou supprimer votre compte, depuis Mon espace.',
    ],
    ferme: 'Pas encore ouvert',
    fermes: {
      paiement: "Paiement : le coaching humain ne s'achète pas encore. Aucune carte n'est demandée.",
      montres:
        'Montres : aucune connexion directe à un compte de montre. Un fichier exporté de votre montre s’importe déjà.',
      relectures:
        'Relectures : un juriste doit encore relire les textes légaux, un kinésithérapeute les conseils de santé, et une personne qualifiée les méthodes d’entraînement.',
      videos: "Vidéos : à produire, aucune n'est publiée.",
      anglais: 'Anglais : traduit, pas encore publié.',
    },
  },
  rubriques: {
    titre: 'À lire et à utiliser sans compte',
    cartes: [
      {
        href: '/apprendre',
        titre: 'Apprendre',
        texte: 'Six fiches de cours et les méthodes de coureurs du monde entier, du plus simple au plus technique.',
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
        texte: 'Les clubs ouverts, les challenges collectifs et une sortie gratuite à Montréal, à confirmer.',
      },
    ],
  },
  coaching: {
    titre: 'Coaching humain',
    texte:
      'Les séances, les volumes et les jours se décident à deux, d’après votre profil et ce que vous acceptez de montrer. Le détail de l’offre sera précisé avant l’ouverture.',
    lien: 'Voir le coaching',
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
  description:
    'Sample plan, training log, analysis and running community in one free account. Lessons and tools open to everyone. Made in Montréal.',
  lead: 'One free account holds your plan, your runs, your analysis and the community. Your log stays private until you choose to share.',
  creerCompte: 'Create my account',
  ouvrirEspace: 'Open my space',
  sansCompte: 'Read the lessons without an account',
  prix: `Human coaching: ${prixMensuel('en')} per month, before tax.`,
  paiementCoupe: 'Payment is not enabled yet: the site takes no orders.',
  espaces: {
    titre: 'Five spaces, one account',
    lead: "What opens once you're signed in. The previews follow the real screens, with fictional data.",
    exemple: 'Sample screen, fictional data',
    pseudo: 'your-username',
    textes: {
      aujourdhui:
        "The current week, today's session and what's left to do. On day one, it guides you through three steps.",
      entrainement:
        'A sample plan built from your goal and your free days, to place on your calendar. A coach has to validate it.',
      activites: 'Every run, logged by hand or read from a GPX, TCX or FIT file. It starts out private.',
      analyse:
        'Your distance, your training load and your records, worked out from your log. Missing data is named, never guessed.',
      communaute: 'The runs their authors choose to share, plus clubs and challenges.',
    },
    huitEspaces: `Coaches, academy, training camps: the eight ${MARQUE} spaces`,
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
    titre: "What's open, what isn't",
    ouvert: 'Open',
    ouverts: [
      'Free member account: sample plan, training log, analysis and community.',
      'Without an account: six written lessons and a health section with general information.',
      'Without an account: five tools, the stopwatch, intervals, paces, labels and run import.',
      'Your data: export it or delete your account, from My space.',
    ],
    ferme: 'Not open yet',
    fermes: {
      paiement: 'Payment: human coaching cannot be bought yet. No card is requested.',
      montres:
        'Watches: no direct connection to a watch account. A file exported from your watch can already be imported.',
      relectures:
        'Reviews: a lawyer still has to review the legal pages, a physiotherapist the health guidance, and a qualified person the training methods.',
      videos: 'Videos: to be produced, none published.',
      anglais: 'English: translated, not published yet.',
    },
  },
  rubriques: {
    titre: 'Read and use without an account',
    cartes: [
      {
        href: '/apprendre',
        titre: 'Learn',
        texte: 'Six written lessons and methods from runners around the world, from the basics to the technical.',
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
        texte: 'Open clubs, group challenges and a free group run in Montréal, to be confirmed.',
      },
    ],
  },
  coaching: {
    titre: 'Human coaching',
    texte:
      'Sessions, volumes and days are decided together, from your profile and what you agree to show. What the offer includes will be spelled out before it opens.',
    lien: 'See the coaching',
  },
  coach: {
    titre: 'Athlete and coach',
    texte:
      "Alexandre Ben Amor, athlete and coach, is behind this content. The athlete and coach page presents Alexandre's background and results with care.",
    lien: 'Read the athlete and coach page',
  },
};

export const textesAccueil = textesParLangue<TextesAccueil>({ fr, en });
