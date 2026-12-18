/**
 * La méthode BENEX ATHLETIC : principes généraux d'entraînement. Prudents, sourcés quand ils
 * renvoient à la littérature, sans résultat d'athlète inventé.
 */
export interface Source {
  auteurs: string;
  annee: number;
  titre: string;
  revue: string;
  doi?: string;
}

export interface Principe {
  id: string;
  titre: string;
  resume: string;
  paragraphes: readonly string[];
  enPratique: readonly string[];
  sources?: readonly Source[];
}

export const principes: readonly Principe[] = [
  {
    id: 'progressivite',
    titre: 'Progresser par petites étapes',
    resume:
      'Le corps s’adapte à une charge qui augmente doucement. Les sauts brusques de volume exposent aux blessures.',
    paragraphes: [
      'Courir plus, plus vite ou plus longtemps : chaque progression est une nouvelle charge. Le cœur et le souffle s’adaptent vite, les tendons et les os plus lentement.',
      'Les études sur les coureurs associent les hausses brusques de volume hebdomadaire à davantage de blessures. BENEX ATHLETIC fait donc progresser la charge par paliers et prévoit une semaine allégée à intervalles réguliers.',
    ],
    enPratique: [
      'Une seule variable à la fois : la durée, ou l’intensité, pas les deux.',
      'Une semaine allégée régulière dans chaque plan.',
      'Après une coupure, on reprend plus bas qu’avant.',
    ],
    sources: [
      {
        auteurs: 'Nielsen R. Ø. et coll.',
        annee: 2014,
        titre:
          'Excessive progression in weekly running distance and risk of running-related injuries: an association which varies according to type of injury',
        revue: 'Journal of Orthopaedic & Sports Physical Therapy, 44(10), 739-747',
      },
      {
        auteurs: 'Gabbett T. J.',
        annee: 2016,
        titre:
          'The training–injury prevention paradox: should athletes be training smarter and harder?',
        revue: 'British Journal of Sports Medicine, 50(5), 273-280',
      },
    ],
  },
  {
    id: 'intensite',
    titre: 'Courir surtout facile',
    resume:
      'La majorité du temps se court à une allure où l’on peut parler. Les séances intenses sont rares et soignées.',
    paragraphes: [
      'Chez les coureurs d’endurance, une large part de l’entraînement se fait à faible intensité, et une petite part à haute intensité. Cette répartition permet d’accumuler du volume sans s’épuiser.',
      'Dans un plan BENEX ATHLETIC, la plupart des séances sont des footings et des sorties longues en endurance fondamentale. Une ou deux séances clés par semaine portent l’intensité.',
    ],
    enPratique: [
      'En footing, vous pouvez parler en phrases complètes.',
      'Au plus deux séances intenses par semaine.',
      'Jamais deux séances intenses deux jours de suite.',
    ],
    sources: [
      {
        auteurs: 'Seiler S.',
        annee: 2010,
        titre:
          'What is best practice for training intensity and duration distribution in endurance athletes?',
        revue: 'International Journal of Sports Physiology and Performance, 5(3), 276-291',
      },
    ],
  },
  {
    id: 'recuperation',
    titre: 'Récupérer pour assimiler',
    resume:
      'On progresse entre les séances, pas pendant. Le repos, le sommeil et les jours faciles font partie du plan.',
    paragraphes: [
      'Une séance crée de la fatigue ; c’est pendant la récupération que le corps s’adapte. Sans repos, la fatigue s’accumule et la progression s’arrête.',
      'Chaque plan BENEX ATHLETIC contient des jours de repos, des jours faciles après les séances clés et une semaine allégée régulière.',
    ],
    enPratique: [
      'Au moins un jour de repos complet par semaine.',
      'Un jour facile ou de repos après chaque séance clé.',
      'Le sommeil compte autant que la séance.',
    ],
  },
  {
    id: 'regularite',
    titre: 'La régularité avant tout',
    resume: 'Trois séances chaque semaine valent mieux que six une semaine sur deux.',
    paragraphes: [
      'La forme se construit sur des semaines et des mois. Un plan que l’on peut tenir dans sa vie réelle vaut mieux qu’un plan parfait abandonné en deux semaines.',
      'Le plan BENEX ATHLETIC part de vos jours disponibles et s’ajuste quand une séance est manquée ou reportée, sans chercher à la rattraper à tout prix.',
    ],
    enPratique: [
      'Choisissez des jours que vous pouvez vraiment garder.',
      'Une séance manquée ne se rattrape pas en doublant la suivante.',
    ],
  },
  {
    id: 'technique',
    titre: 'La technique, à petites doses',
    resume: 'Gammes, lignes droites et côtes construisent une foulée plus efficace.',
    paragraphes: [
      'Une bonne foulée se travaille par petites touches : gammes éducatives à l’échauffement, lignes droites en fin de footing, côtes courtes pour la force.',
      'Ces exercices sont courts, faits sans fatigue et en restant relâché.',
    ],
    enPratique: [
      '4 à 6 lignes droites de 80 m après un footing, une à deux fois par semaine.',
      'Des gammes simples avant chaque séance clé.',
    ],
  },
  {
    id: 'ecoute',
    titre: 'Écouter son corps',
    resume:
      'Une douleur qui modifie la foulée est un signal d’arrêt. Le plan s’adapte à vous, pas l’inverse.',
    paragraphes: [
      'Les plans BENEX ATHLETIC sont des repères généraux. Ils ne connaissent ni votre histoire médicale ni votre forme du jour.',
      'En cas de douleur, de malaise, d’essoufflement inhabituel ou de fatigue persistante, arrêtez-vous et consultez un professionnel de la santé.',
    ],
    enPratique: [
      'Douleur qui change la foulée : on arrête la séance.',
      'Fatigue inhabituelle : la séance clé devient un footing ou un repos.',
    ],
  },
];
