import type { ContenuPage } from './types';

export const apprendreIndex: ContenuPage = {
  href: '/apprendre',
  kicker: 'Apprendre',
  titre: 'Apprendre à courir',
  lead: 'Des fiches écrites pour comprendre la course à pied, en attendant les vidéos RUNAX.',
  etiquette: { variante: 'neutral', texte: 'Fiches écrites · vidéos à produire' },
  sections: [
    {
      titre: 'Par où commencer',
      paragraphes: [
        "Commencez par la fiche sur la charge d'entraînement : c'est la base de toute progression. Les fiches suivantes couvrent la technique, la vitesse et l'endurance.",
        "Les vidéos correspondantes sont à produire. Aucune vidéo RUNAX n'est publiée à ce jour : la vidéothèque affiche clairement l'état de chaque contenu.",
      ],
    },
  ],
  cartes: [
    {
      href: '/apprendre/cours/progresser-sans-se-blesser',
      titre: 'Progresser sans se blesser',
      texte: "La charge d'entraînement, les règles souvent citées et les signes d'alerte.",
    },
    {
      href: '/apprendre/cours/foulee-et-cadence',
      titre: 'Foulée et cadence',
      texte: 'Courir plus léger : cadence, posture et un essai simple à faire seul.',
    },
    {
      href: '/apprendre/cours/fractionne-sur-piste',
      titre: 'Fractionné sur piste',
      texte: 'Structurer des répétitions courtes sans se cramer.',
    },
    {
      href: '/apprendre/cours/sortie-longue',
      titre: 'La sortie longue',
      texte: 'Tenir la durée à allure facile, et progresser par paliers.',
    },
    {
      href: '/apprendre/cours/allures-et-efforts',
      titre: 'Allures et efforts',
      texte: 'Parler, respirer, mesurer : trois repères pour régler son intensité.',
    },
    {
      href: '/apprendre/cours/echauffement-et-retour-au-calme',
      titre: 'Échauffement et retour au calme',
      texte: 'Une routine simple avant et après chaque séance.',
    },
    {
      href: '/apprendre/methodes-du-monde',
      titre: 'Méthodes du monde',
      texte: "Ce qui peut vraiment être retenu des approches d'ailleurs, sans recette nationale.",
    },
    {
      href: '/videos',
      titre: 'Vidéothèque',
      texte: 'Les vidéos prévues, avec leur état réel : à produire, exemple ou publiée.',
      etiquette: { variante: 'example', texte: 'Aucune vidéo publiée' },
    },
  ],
};

export const entrainementIndex: ContenuPage = {
  href: '/entrainement',
  kicker: "S'entraîner",
  titre: "S'entraîner avec méthode",
  lead: "Des plans d'exemple et des outils de calcul. Les plans doivent être validés par un entraîneur avant usage.",
  etiquette: { variante: 'example', texte: 'Plans : exemples' },
  sections: [
    {
      titre: 'Ce qui est disponible aujourd’hui',
      paragraphes: [
        "Un générateur de plan d'exemple, et quatre outils : chronomètre, minuteur d'intervalles, calculateur d'allure et import de sortie.",
        'Le suivi personnel de vos séances, le calendrier et la synchronisation avec une montre ne sont pas encore ouverts.',
      ],
    },
  ],
  cartes: [
    {
      href: '/entrainement/plans',
      titre: 'Créer un plan (exemple)',
      texte: 'Quatre étapes : objectif, disponibilités, plan de douze semaines ou moins.',
      etiquette: { variante: 'example', texte: 'Exemple' },
    },
    {
      href: '/outils',
      titre: 'Outils',
      texte: "Chronomètre, intervalles, allure et import d'une sortie.",
    },
  ],
};

export const outilsIndex: ContenuPage = {
  href: '/outils',
  parent: { href: '/entrainement', titre: "S'entraîner" },
  kicker: 'Outils',
  titre: 'Outils pour le coureur',
  lead: 'Quatre outils qui fonctionnent dans votre navigateur. Les calculs restent sur votre appareil.',
  sections: [
    {
      titre: 'Ce que ces outils font, et ne font pas',
      paragraphes: [
        "Le chronomètre et le minuteur sont des aides d'entraînement : ils ne remplacent pas un chronométrage officiel.",
        "Le calculateur d'allure donne une estimation. Une prédiction n'est jamais une promesse de performance.",
        "L'import lit un fichier GPX, TCX ou FIT déjà enregistré sur votre appareil. Le fichier n'est pas envoyé à RUNAX.",
      ],
    },
  ],
  cartes: [
    { href: '/outils/chronometre', titre: 'Chronomètre', texte: 'Départ, pause, tours et écarts entre tours.' },
    {
      href: '/outils/intervalles',
      titre: "Minuteur d'intervalles",
      texte: 'Efforts et récupérations répétés, avec le temps restant.',
    },
    {
      href: '/outils/allure',
      titre: "Calculateur d'allure",
      texte: 'Allure à partir d’un temps, et estimations de Riegel (estimation).',
    },
    {
      href: '/outils/import',
      titre: 'Importer une sortie',
      texte: "Résumé d'une sortie GPX, TCX ou FIT, analysée dans votre navigateur.",
    },
  ],
};

export const communauteIndex: ContenuPage = {
  href: '/communaute',
  kicker: 'Communauté',
  titre: 'La communauté RUNAX',
  lead: 'La communauté ouvre progressivement. Ce qui est prêt est indiqué ; ce qui reste à construire aussi.',
  etiquette: { variante: 'neutral', texte: 'En préparation' },
  sections: [
    {
      titre: "Ce qui est ouvert aujourd'hui",
      paragraphes: ['Une sortie de course gratuite à Montréal, dont les détails restent à confirmer.'],
    },
    {
      titre: 'Ce qui est prévu, non ouvert',
      paragraphes: [
        'Profils de coureurs, partage de sorties, bravos et commentaires. Ces fonctions demandent des comptes membres et des règles de confidentialité strictes. Elles ne sont pas encore disponibles.',
      ],
    },
    {
      titre: 'Règles prévues',
      paragraphes: ['Ces règles sont un projet, à appliquer avant toute ouverture.'],
      liste: [
        'Partage privé par défaut.',
        'Aucune position GPS partagée sans autorisation explicite.',
        'Possibilité de bloquer et de signaler un membre.',
        "Aucune donnée issue de Strava ne sera affichée à d'autres personnes.",
      ],
    },
  ],
  cartes: [
    {
      href: '/communaute/sortie-montreal',
      titre: 'Sortie gratuite à Montréal',
      texte: 'Une sortie de groupe ouverte. Lieu, jour et heure à confirmer.',
      etiquette: { variante: 'confirm', texte: 'À confirmer' },
    },
  ],
};
