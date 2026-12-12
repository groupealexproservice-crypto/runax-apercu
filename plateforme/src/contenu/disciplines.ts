/**
 * Contenu des trois disciplines. Les semaines et séances sont des EXEMPLES :
 * elles portent l'étiquette « Exemple » et la mention « Plan à valider par un entraîneur ».
 * L'auteur des plans est à confirmer (docs/a-confirmer.md, point 5).
 */
export type DisciplineId = 'piste' | 'route' | 'trail';

export interface Seance {
  nom: string;
  type: 'cle' | 'facile' | 'longue' | 'technique' | 'repos';
  echauffement?: string;
  corps: string;
  retourAuCalme?: string;
  intention: string;
}

export interface JourType {
  jour: string;
  seance: string;
  type: Seance['type'];
}

export interface Discipline {
  id: DisciplineId;
  numero: '01' | '02' | '03';
  nom: string;
  accroche: string;
  intro: string;
  objectifs: readonly string[];
  semaine: readonly JourType[];
  seances: readonly Seance[];
  conseils: readonly string[];
}

export const niveaux = [
  {
    nom: 'Débuter',
    texte:
      'Vous courez 20 à 30 minutes sans vous arrêter. Trois séances par semaine, presque toutes en endurance facile.',
  },
  {
    nom: 'Progresser',
    texte:
      'Vous courez régulièrement depuis plusieurs mois. Trois ou quatre séances, dont une séance de qualité.',
  },
  {
    nom: 'Performer',
    texte:
      'Vous préparez des compétitions. Quatre à six séances, deux séances de qualité au plus, une semaine allégée régulière.',
  },
] as const;

export const disciplines: readonly Discipline[] = [
  {
    id: 'piste',
    numero: '01',
    nom: 'Piste',
    accroche: 'Vitesse, rythme et technique au tour près.',
    intro:
      "La piste apprend à courir juste : une allure tenue au tour près, une foulée efficace et la capacité de changer de rythme. C'est le terrain du 800 m au 5000 m, et du 3000 m steeple.",
    objectifs: ['1500 m', '3000 m et 5000 m', '3000 m steeple', 'Gagner en vitesse pour la route'],
    semaine: [
      { jour: 'Lundi', seance: 'Repos', type: 'repos' },
      { jour: 'Mardi', seance: 'Fractionné court sur piste', type: 'cle' },
      { jour: 'Mercredi', seance: 'Footing 30 à 40 min', type: 'facile' },
      { jour: 'Jeudi', seance: 'Repos ou renforcement léger', type: 'repos' },
      { jour: 'Vendredi', seance: 'Technique et lignes droites', type: 'technique' },
      { jour: 'Samedi', seance: 'Repos', type: 'repos' },
      { jour: 'Dimanche', seance: 'Sortie longue 50 à 70 min', type: 'longue' },
    ],
    seances: [
      {
        nom: 'Fractionné court',
        type: 'cle',
        echauffement: '15 min de footing, gammes, 4 lignes droites',
        corps: '8 × 400 m à allure 3000 m, récupération 200 m en trottinant',
        retourAuCalme: '10 min de footing lent',
        intention:
          'Tenir une allure rapide en restant relâché, et la même allure du premier au dernier 400 m.',
      },
      {
        nom: 'Technique de franchissement',
        type: 'technique',
        echauffement: '15 min de footing, mobilité des hanches',
        corps:
          '6 à 8 passages de haie à allure contrôlée, haie basse d’abord, puis 4 lignes droites de 80 m',
        intention: 'Franchir sans casser la foulée. La qualité prime sur le nombre de passages.',
      },
      {
        nom: 'Footing',
        type: 'facile',
        corps: '30 à 40 min en endurance fondamentale',
        intention: 'Une allure qui permet de parler en phrases complètes.',
      },
    ],
    conseils: [
      'Courez les séances rapides dans le sens habituel de la piste et alternez les couloirs extérieurs pour les récupérations.',
      'Gardez au moins un jour facile ou de repos entre deux séances de qualité.',
    ],
  },
  {
    id: 'route',
    numero: '02',
    nom: 'Route',
    accroche: 'Du 5 km au marathon, une allure qui tient jusqu’au bout.',
    intro:
      "La route récompense la régularité. On y construit une endurance solide, puis une allure spécifique qu'on sait tenir le jour de la course, du 5 km au marathon.",
    objectifs: ['5 km', '10 km', 'Semi-marathon', 'Marathon'],
    semaine: [
      { jour: 'Lundi', seance: 'Repos', type: 'repos' },
      { jour: 'Mardi', seance: 'Fractionné long', type: 'cle' },
      { jour: 'Mercredi', seance: 'Repos', type: 'repos' },
      { jour: 'Jeudi', seance: 'Footing 40 min et 6 lignes droites', type: 'facile' },
      { jour: 'Vendredi', seance: 'Repos', type: 'repos' },
      { jour: 'Samedi', seance: 'Footing facile 30 min', type: 'facile' },
      { jour: 'Dimanche', seance: 'Sortie longue 1 h à 1 h 15', type: 'longue' },
    ],
    seances: [
      {
        nom: 'Fractionné long',
        type: 'cle',
        echauffement: '15 min de footing, gammes',
        corps: '6 × 1000 m à allure 10 km, récupération 90 s en trottinant',
        retourAuCalme: '10 min de footing lent',
        intention:
          'Apprendre l’allure 10 km et la tenir sans accélérer sur les dernières répétitions.',
      },
      {
        nom: 'Seuil',
        type: 'cle',
        echauffement: '15 min de footing',
        corps: '3 × 8 min à allure seuil, récupération 2 min en trottinant',
        retourAuCalme: '10 min de footing lent',
        intention: 'Un effort soutenu mais contrôlé : vous pouvez encore dire quelques mots.',
      },
      {
        nom: 'Sortie longue',
        type: 'longue',
        corps: '1 h à 1 h 15 en endurance fondamentale, sur un parcours plat',
        intention: 'Construire l’endurance. L’allure reste facile du début à la fin.',
      },
    ],
    conseils: [
      'Augmentez votre volume par petites étapes et prévoyez une semaine allégée régulièrement.',
      'Testez votre ravitaillement pendant les sorties longues, jamais le jour de la course.',
    ],
  },
  {
    id: 'trail',
    numero: '03',
    nom: 'Trail',
    accroche: 'Monter, descendre, durer. En nature.',
    intro:
      "Le trail ajoute le dénivelé, le terrain et la durée. On y travaille la force en montée, l'aisance en descente et la gestion de l'effort sur des sorties plus longues.",
    objectifs: ['Premier trail court', 'Trail de 20 à 40 km', 'Trail long, avec un entraîneur'],
    semaine: [
      { jour: 'Lundi', seance: 'Repos', type: 'repos' },
      { jour: 'Mardi', seance: 'Côtes courtes', type: 'cle' },
      { jour: 'Mercredi', seance: 'Repos', type: 'repos' },
      { jour: 'Jeudi', seance: 'Footing 45 min vallonné', type: 'facile' },
      { jour: 'Vendredi', seance: 'Renforcement et mobilité 20 min', type: 'technique' },
      { jour: 'Samedi', seance: 'Repos', type: 'repos' },
      { jour: 'Dimanche', seance: 'Sortie longue en nature 1 h 30', type: 'longue' },
    ],
    seances: [
      {
        nom: 'Côtes courtes',
        type: 'cle',
        echauffement: '15 min de footing',
        corps: '10 × 45 s en montée, récupération en descente au trot',
        retourAuCalme: '10 min de footing lent',
        intention: 'Pousser avec les hanches, buste légèrement penché, cadence vive.',
      },
      {
        nom: 'Sortie longue avec dénivelé',
        type: 'longue',
        corps: '1 h 30 en nature, en marchant activement dans les montées raides',
        intention: 'Gérer l’effort à la sensation plutôt qu’à l’allure.',
      },
      {
        nom: 'Descente technique',
        type: 'technique',
        echauffement: '15 min de footing',
        corps: '6 descentes de 1 à 2 min à vitesse modérée, remontée en marchant',
        intention: 'Regarder loin, petits pas rapides, bras libres pour l’équilibre.',
      },
    ],
    conseils: [
      'Partez avec de l’eau, un téléphone chargé et prévenez quelqu’un de votre parcours.',
      'Les descentes sollicitent fortement les cuisses : augmentez-les progressivement.',
    ],
  },
];

export const disciplineParId = (id: DisciplineId): Discipline => {
  const trouvee = disciplines.find((d) => d.id === id);
  if (!trouvee) throw new Error(`Discipline inconnue : ${id}`);
  return trouvee;
};
