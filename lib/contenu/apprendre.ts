import type { ContenuPage } from './types';
import { MARQUE } from '@/lib/ecosysteme/marque';

const ECRITE = { variante: 'neutral', texte: `Fiche écrite · vidéo ${MARQUE} à produire` } as const;

/** Six fiches de cours écrites. Les vidéos correspondantes sont à produire ; aucune n'est publiée. */
export const coursFiches: ContenuPage[] = [
  {
    href: '/apprendre/cours/foulee-et-cadence',
    parent: { href: '/apprendre', titre: 'Apprendre' },
    kicker: 'Cours · Technique',
    titre: 'Foulée et cadence : courir plus léger',
    lead: "Ce qui se mesure et ce qui s'observe : la cadence, la longueur de foulée, la posture. Une fiche pour comprendre avant de corriger.",
    etiquette: ECRITE,
    sante: 'general',
    sections: [
      {
        titre: "Ce qu'on appelle la cadence",
        paragraphes: [
          "La cadence est le nombre de pas par minute. Beaucoup de coureurs de route se situent entre 160 et 180 pas par minute, mais cette valeur dépend de la taille, de la vitesse et du niveau. Une cible universelle n'est pas utile : comparez-vous à vos propres valeurs.",
        ],
      },
      {
        titre: 'Corriger sans forcer',
        paragraphes: ['Une correction se fait par petites étapes, une seule à la fois.'],
        liste: [
          'Augmenter la cadence de 5 % au maximum à la fois.',
          'Garder la même vitesse en raccourcissant légèrement le pas.',
          'Vérifier avec une montre qui affiche la cadence, ou avec un métronome.',
        ],
      },
      {
        titre: 'Posture',
        paragraphes: [
          "Regard vers l'horizon, épaules basses, bassin neutre, bras pliés à environ 90 degrés. La tête reste dans l'axe du tronc, sans pencher vers l'avant depuis la taille.",
        ],
      },
      {
        titre: 'Ce que disent les études',
        paragraphes: [
          "Certaines études suggèrent qu'une légère hausse de la cadence peut réduire la charge sur les genoux, mais les résultats ne sont pas constants d'un coureur à l'autre. Cette fiche propose des pistes d'essai, pas une garantie de prévention.",
        ],
      },
      {
        titre: 'Essai simple',
        paragraphes: [
          'Lors de 10 minutes de footing facile, comptez vos pas pendant 30 secondes puis multipliez par deux. Notez le chiffre, changez un seul élément, et comparez après une semaine.',
        ],
      },
    ],
  },
  {
    href: '/apprendre/cours/progresser-sans-se-blesser',
    parent: { href: '/apprendre', titre: 'Apprendre' },
    kicker: 'Cours · Charge',
    titre: "Progresser sans se blesser : la charge d'entraînement",
    lead: 'Le corps progresse quand une charge suffisante est suivie de temps de récupération. Comment augmenter sans brûler les étapes.',
    etiquette: ECRITE,
    sante: 'general',
    sections: [
      {
        titre: 'Le principe',
        paragraphes: [
          "Le corps s'adapte à une charge à condition qu'elle soit suffisante, puis qu'il ait le temps de récupérer. La progression est donc une succession de hausses et de périodes d'assimilation.",
        ],
      },
      {
        titre: 'Les règles souvent citées',
        paragraphes: ['Ces règles sont des repères pratiques, pas des lois scientifiques.'],
        liste: [
          "Augmenter le volume hebdomadaire progressivement. La « règle des 10 % » est très répandue, mais elle n'a pas de preuve scientifique définitive.",
          'Prévoir une semaine allégée toutes les trois ou quatre semaines.',
          "Ne pas augmenter en même temps le volume, l'intensité et la fréquence.",
        ],
      },
      {
        titre: "Les signes d'alerte",
        paragraphes: [
          'Une douleur qui augmente pendant la course ou qui persiste le lendemain, une fatigue qui ne disparaît pas après deux jours de repos, un sommeil ou une humeur qui se dégradent. En cas de douleur persistante, consultez un professionnel de la santé.',
        ],
      },
      {
        titre: 'Le premier repère : le ressenti',
        paragraphes: [
          "Notez votre ressenti après chaque séance sur une échelle de 0 à 10 et suivez la durée de vos semaines. Ce sont des repères simples, qui ne remplacent pas l'avis d'un entraîneur ou d'un professionnel de la santé.",
        ],
      },
      {
        titre: 'Limite de cette fiche',
        paragraphes: [
          "Les liens entre la charge et les blessures sont surtout observés dans des études d'observation : ils montrent des tendances, pas des causes certaines.",
        ],
      },
    ],
  },
  {
    href: '/apprendre/cours/fractionne-sur-piste',
    parent: { href: '/apprendre', titre: 'Apprendre' },
    kicker: 'Cours · Vitesse',
    titre: 'Fractionné sur piste : le travail de vitesse',
    lead: 'Des répétitions courtes et intenses pour travailler la vitesse et tenir un rythme élevé. Comment les structurer sans se cramer.',
    etiquette: ECRITE,
    sante: 'general',
    sections: [
      {
        titre: 'À quoi ça sert',
        paragraphes: [
          "Les répétitions courtes et intenses améliorent la vitesse et la capacité à maintenir un rythme élevé. Elles ne remplacent pas le volume de base : elles s'y ajoutent.",
        ],
      },
      {
        titre: 'Structure type',
        paragraphes: ['Exemple de structure, à adapter à votre niveau.'],
        liste: [
          'Échauffement de 15 à 20 minutes, avec des lignes droites progressives.',
          'Répétitions : par exemple 6 × 400 m ou 8 × 300 m, à une allure contrôlée.',
          'Récupération complète entre les répétitions : 60 à 90 secondes de marche ou de footing lent.',
          'Retour au calme de 10 minutes.',
        ],
      },
      {
        titre: "Régler l'allure",
        paragraphes: [
          `L'allure des répétitions se règle sur une performance récente ou sur le ressenti, pas sur un chiffre imposé. Aucune allure cible ${MARQUE} n'est confirmée sans validation du coach.`,
        ],
      },
      {
        titre: 'Erreur fréquente',
        paragraphes: [
          'Partir trop vite à la première répétition et finir épuisé. La dernière répétition doit ressembler à la première.',
        ],
      },
      {
        titre: 'Fréquence',
        paragraphes: ['Pour la plupart des coureurs au début, une séance de fractionné par semaine suffit.'],
      },
    ],
  },
  {
    href: '/apprendre/cours/sortie-longue',
    parent: { href: '/apprendre', titre: 'Apprendre' },
    kicker: 'Cours · Endurance',
    titre: 'La sortie longue : tenir la durée',
    lead: "Un entraînement à allure facile qui développe l'endurance et prépare le corps à la durée.",
    etiquette: ECRITE,
    sante: 'general',
    sections: [
      {
        titre: 'Son rôle',
        paragraphes: [
          "La sortie longue développe l'endurance aérobie, ainsi que la résistance des muscles et des tendons, à allure facile.",
        ],
      },
      {
        titre: 'Règles de base',
        paragraphes: [],
        liste: [
          'Garder une allure de conversation.',
          "Augmenter la durée progressivement, par paliers d'environ 10 à 15 % à la fois.",
          'Une seule sortie longue par semaine.',
          "Éviter de la placer la veille d'une séance intense.",
        ],
      },
      {
        titre: "Boire et s'alimenter",
        paragraphes: [
          "Pour les sorties de plus de 60 minutes, buvez régulièrement et testez vos repas avant l'entraînement. Les besoins varient beaucoup d'une personne à l'autre : ce n'est pas une prescription.",
        ],
      },
      {
        titre: 'Route et trail',
        paragraphes: [
          'En trail, le dénivelé compte autant que la distance : deux heures en côte ne représentent pas deux heures de plat.',
        ],
      },
    ],
  },
  {
    href: '/apprendre/cours/allures-et-efforts',
    parent: { href: '/apprendre', titre: 'Apprendre' },
    kicker: 'Cours · Repères',
    titre: 'Allures et efforts : parler, respirer, mesurer',
    lead: "Trois repères simples pour régler l'intensité sans montre, puis avec une montre.",
    etiquette: ECRITE,
    sante: 'general',
    sections: [
      {
        titre: 'Le test de la parole',
        paragraphes: [
          'En footing, vous pouvez dire une phrase complète sans reprendre votre souffle. En effort soutenu, quelques mots seulement. En répétitions courtes, un mot au plus.',
        ],
      },
      {
        titre: 'Les zones',
        paragraphes: [
          "On découpe souvent l'effort en cinq zones, de la récupération au sprint. Les modèles varient selon les sources : pour commencer, retenez trois niveaux, facile, soutenu et très dur.",
        ],
      },
      {
        titre: 'La fréquence cardiaque',
        paragraphes: [
          "C'est un indicateur utile mais décalé : elle réagit lentement aux changements de vitesse et varie avec la chaleur, le sommeil et le stress.",
        ],
      },
      {
        titre: 'Allures cibles',
        paragraphes: [
          `Les allures proposées dans les plans ${MARQUE} sont des exemples. Une allure cible n'est confirmée qu'après validation par le coach.`,
        ],
      },
      {
        titre: 'Estimer une allure',
        paragraphes: [
          "L'outil Calculateur d'allure transforme un temps réalisé en allure, puis estime d'autres distances avec la méthode de Riegel. C'est une estimation, pas une promesse.",
        ],
      },
    ],
  },
  {
    href: '/apprendre/cours/echauffement-et-retour-au-calme',
    parent: { href: '/apprendre', titre: 'Apprendre' },
    kicker: 'Cours · Préparation',
    titre: 'Échauffement et retour au calme',
    lead: 'Préparer le corps aux efforts qui viennent, puis le ramener doucement au calme.',
    etiquette: ECRITE,
    sante: 'general',
    sections: [
      {
        titre: 'Pourquoi',
        paragraphes: [
          "L'échauffement élève progressivement la fréquence cardiaque, la température musculaire et la mobilité des articulations avant un effort intense.",
        ],
      },
      {
        titre: 'Un échauffement simple, 10 à 15 minutes',
        paragraphes: [],
        liste: [
          '5 minutes de marche ou de footing très facile.',
          'Mobilité dynamique : hanches, chevilles, genoux, environ une minute chacun.',
          'Gammes courtes : talons-fesses, montées de genoux, pas chassés.',
          '2 ou 3 accélérations progressives de 15 à 20 secondes avant la séance.',
        ],
      },
      {
        titre: 'Le retour au calme',
        paragraphes: [
          "Cinq à dix minutes de footing ou de marche, puis quelques étirements doux si la sensation est agréable. L'étirement n'a pas démontré de capacité à prévenir les blessures : il sert surtout au confort.",
        ],
      },
      {
        titre: 'Quand la douleur apparaît',
        paragraphes: [
          'Une gêne qui persiste ou qui modifie votre foulée mérite un avis professionnel, pas un étirement de plus.',
        ],
      },
    ],
  },
];

export const methodesDuMonde: ContenuPage = {
  href: '/apprendre/methodes-du-monde',
  parent: { href: '/apprendre', titre: 'Apprendre' },
  kicker: 'Apprendre · Approches',
  titre: 'Méthodes du monde',
  lead: 'On parle souvent de « la méthode kényane » ou « éthiopienne ». Ce raccourci est trompeur. Voici ce qui peut vraiment être retenu.',
  etiquette: { variante: 'confirm', texte: `Vidéos ${MARQUE} à produire` },
  sections: [
    {
      titre: 'Un sujet mal posé',
      paragraphes: [
        `Des athlètes de nombreux pays et de nombreux clubs obtiennent des résultats avec des approches très différentes. ${MARQUE} ne présente donc pas de recette nationale. Les résultats d'un athlète ne tiennent pas à une seule méthode.`,
      ],
    },
    {
      titre: 'Ce qui est assez documenté',
      paragraphes: ['Ces éléments reviennent dans la littérature, à des degrés de preuve variables.'],
      liste: [
        'Le volume réalisé à allure facile compte parmi les facteurs communs aux approches de haut niveau.',
        'Le travail en groupe, avec des rythmes partagés, peut aider la motivation et la régularité.',
        "L'altitude et le mode de vie influencent la récupération et l'adaptation. Leurs effets sont débattus et dépendent du contexte.",
        "La progression sur plusieurs années compte davantage qu'une période d'intensité.",
      ],
    },
    {
      titre: `Ce que ${MARQUE} retient`,
      paragraphes: [
        'Les principes sont plus utiles que les recettes : progressivité, équilibre entre effort et récupération, objectifs personnels.',
      ],
    },
  ],
};
