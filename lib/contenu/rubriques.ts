import { LIMITES_PLAN } from '@/lib/domain/plan';
import { MARQUE } from '@/lib/ecosysteme/marque';
import type { ContenuPage } from './types';

export const apprendreIndex: ContenuPage = {
  href: '/apprendre',
  kicker: 'Apprendre',
  titre: 'Apprendre à courir',
  lead: `Des fiches écrites pour comprendre la course à pied, en attendant les vidéos ${MARQUE}.`,
  etiquette: { variante: 'neutral', texte: 'Fiches écrites · vidéos à produire' },
  sections: [
    {
      titre: 'Par où commencer',
      paragraphes: [
        "Commencez par la fiche sur la charge d'entraînement : c'est la base de toute progression. Les fiches suivantes couvrent la technique, la vitesse et l'endurance.",
        `Les vidéos correspondantes sont à produire. Aucune vidéo ${MARQUE} n'est publiée à ce jour : la vidéothèque affiche clairement l'état de chaque contenu.`,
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
        "Un générateur de plan d'exemple, et six outils : chronomètre, minuteur d'intervalles, calculateur d'allure, addition d'étiquettes nutritionnelles, repères de nutrition sportive et import de sortie.",
        "Avec un compte, Mon espace garde vos sorties et vos plans d'exemple, que vous pouvez placer dans un calendrier. La synchronisation avec une montre n'est pas ouverte : l'import d'un fichier la remplace pour l'instant.",
      ],
    },
  ],
  cartes: [
    {
      href: '/entrainement/plans',
      titre: 'Créer un plan (exemple)',
      // Nombre d'étapes et durées du générateur (components/entrainement/GenerateurPlan.tsx, LIMITES_PLAN).
      texte: `Trois étapes : objectif, disponibilités, puis un plan de ${LIMITES_PLAN.semainesMin} à ${LIMITES_PLAN.semainesMax} semaines.`,
      etiquette: { variante: 'example', texte: 'Exemple' },
    },
    {
      href: '/outils',
      titre: 'Outils',
      texte: "Chronomètre, intervalles, allure, étiquettes et import d'une sortie.",
    },
  ],
};

export const outilsIndex: ContenuPage = {
  href: '/outils',
  parent: { href: '/entrainement', titre: "S'entraîner" },
  kicker: 'Outils',
  titre: 'Outils pour le coureur',
  lead: 'Cinq outils qui fonctionnent dans votre navigateur. Les calculs restent sur votre appareil.',
  sections: [
    {
      titre: 'Ce que ces outils font, et ne font pas',
      paragraphes: [
        "Le chronomètre et le minuteur sont des aides d'entraînement : ils ne remplacent pas un chronométrage officiel.",
        "Le calculateur d'allure donne une estimation. Une prédiction n'est jamais une promesse de performance.",
        `L'import lit un fichier GPX, TCX ou FIT déjà enregistré sur votre appareil. Le fichier n'est pas envoyé à ${MARQUE}.`,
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
      href: '/outils/nutrition',
      titre: 'Addition des étiquettes',
      texte: 'Additionnez les valeurs imprimées sur vos étiquettes. Aucun conseil, rien d’enregistré.',
    },
    {
      href: '/outils/nutrition-sportive',
      titre: 'Repères de nutrition sportive',
      texte: 'Fourchettes publiées de glucides et d’hydratation. Ni avis médical, ni avis diététique.',
    },
    {
      href: '/outils/import',
      titre: 'Importer une sortie',
      texte: "Résumé d'une sortie GPX, TCX ou FIT, analysée dans votre navigateur.",
    },
  ],
};
