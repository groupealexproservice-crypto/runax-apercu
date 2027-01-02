/**
 * Leçons ajoutées aux parcours débutant, intermédiaire et avancé. Contenus généraux, sources publiques, relecture
 * professionnelle requise. Les vidéos correspondantes ne sont pas tournées : voir PRODUCTION_HUMAINE_ACADEMIE.
 */
import type { ForfaitAcademie } from './academie-droits';

export type DisciplineLecon = 'toutes' | 'route' | 'piste' | 'trail' | 'cross';
export type NiveauLecon = 'tous' | 'debut' | 'regulier' | 'confirme' | 'competition';

export interface ReferenceLecon {
  titre: string;
  url: string;
}

export interface LeconAcademie {
  id: string;
  titre: string;
  resume: string;
  etapes: readonly string[];
  lecons: readonly string[];
  references: readonly ReferenceLecon[];
  disciplines: readonly DisciplineLecon[];
  niveaux: readonly NiveauLecon[];
  exigence: 'lecture' | 'profil' | 'rpe';
  forfaitMinimum: ForfaitAcademie;
  relectureProfessionnelle: true;
}

export const PRODUCTION_HUMAINE_ACADEMIE = [
  {
    id: 'video-technique',
    titre: 'Vidéo : observer cadence, posture et foulée',
    raison: 'Aucune vidéo n’est tournée. Une captation réelle, un droit à l’image et un montage humain sont requis.',
  },
  {
    id: 'video-echauffement',
    titre: 'Vidéo : échauffement et retour au calme',
    raison: 'Les démonstrations de mobilité demandent une personne filmée et une relecture en préparation physique.',
  },
  {
    id: 'video-renforcement',
    titre: 'Vidéo : préparation physique du coureur',
    raison:
      'Les exercices de renforcement ne peuvent pas être inventés en images de synthèse présentées comme réelles.',
  },
  {
    id: 'relecture-nutrition',
    titre: 'Relecture des leçons et du calculateur de nutrition',
    raison: 'Une ou un nutritionniste du sport doit relire les textes avant toute mise en avant commerciale.',
  },
  {
    id: 'relecture-sante',
    titre: 'Relecture des leçons de récupération, de mental et de charge',
    raison: 'Une personne qualifiée en santé ou en sciences du sport doit relire ces contenus.',
  },
  {
    id: 'admin-contenus',
    titre: 'Gestion administrative des contenus',
    raison:
      'L’édition des leçons par l’équipe n’est pas ouverte : le catalogue reste dans le code, relu avant publication.',
  },
] as const;

const CDC = {
  titre: 'CDC — Physical Activity Guidelines for Adults',
  url: 'https://www.cdc.gov/physical-activity-basics/guidelines/adults.html',
};
const OMS = {
  titre: 'OMS — Lignes directrices sur l’activité physique et la sédentarité',
  url: 'https://www.who.int/publications/i/item/9789240015128',
};
const ACSM = {
  titre: 'ACSM / AND / DC — Nutrition and Athletic Performance, 2016',
  url: 'https://pubmed.ncbi.nlm.nih.gov/26891166/',
};
const ACSM_EAU = {
  titre: 'ACSM — Exercise and Fluid Replacement, 2007',
  url: 'https://pubmed.ncbi.nlm.nih.gov/17277604/',
};

export const LECONS_PARCOURS: readonly LeconAcademie[] = [
  {
    id: 'technique-cadence',
    titre: 'Observer sa foulée sans se forcer',
    resume:
      'La cadence, la posture et la longueur de foulée s’observent. Aucune cible unique ne convient à tout le monde. Relecture professionnelle requise.',
    etapes: [
      'La cadence est le nombre de pas par minute. Elle varie avec la taille, la vitesse et le terrain.',
      'Une correction se fait par petites étapes, un seul élément à la fois.',
      'Une douleur qui augmente pendant la course n’est pas un détail de technique : arrêtez et demandez un avis de santé.',
    ],
    lecons: [
      'Beaucoup de coureurs de route se situent autour de 160 à 180 pas par minute, sans que cela soit une norme.',
      'Comparer sa cadence à ses propres sorties est plus utile que de copier un chiffre vu ailleurs.',
      'Cette leçon n’est ni un diagnostic ni un programme de rééducation.',
    ],
    references: [CDC, OMS],
    disciplines: ['toutes'],
    niveaux: ['tous'],
    exigence: 'lecture',
    forfaitMinimum: 'free',
    relectureProfessionnelle: true,
  },
  {
    id: 'echauffement-retour',
    titre: 'Échauffement et retour au calme',
    resume:
      'Quelques minutes plus faciles avant et après la séance aident à passer d’un état à l’autre. Relecture professionnelle requise.',
    etapes: [
      'L’échauffement commence plus lentement que le corps de séance.',
      'Le retour au calme diminue progressivement l’effort, sans sprint final improvisé.',
      'Ces minutes comptent dans la durée notée au journal si vous les avez vraiment courues.',
    ],
    lecons: [
      'Un échauffement n’a pas besoin d’être long pour une sortie facile.',
      'Les étirements forcés à froid ne sont pas présentés ici comme une obligation.',
      'En cas de malaise, de douleur thoracique ou d’essoufflement inhabituel, arrêtez et consultez.',
    ],
    references: [CDC, OMS],
    disciplines: ['toutes'],
    niveaux: ['tous'],
    exigence: 'lecture',
    forfaitMinimum: 'free',
    relectureProfessionnelle: true,
  },
  {
    id: 'recuperation-generale',
    titre: 'Laisser le temps de récupérer',
    resume:
      'La progression vient d’une charge suivie de récupération. Le sommeil, les jours plus faciles et les signaux d’alerte comptent. Relecture professionnelle requise.',
    etapes: [
      'Une semaine allégée toutes les trois ou quatre semaines est un repère pratique, pas une loi.',
      'Une fatigue qui ne baisse pas après deux jours plus faciles mérite d’être prise au sérieux.',
      'Cette leçon ne pose aucun diagnostic et ne remplace pas un avis de santé.',
    ],
    lecons: [
      'Le sommeil fait partie de la récupération, au même titre que les jours plus faciles.',
      'Enchaîner les séances dures sans baisse de charge augmente le risque de surcharge.',
      'Une douleur persistante, une fièvre ou un malaise : arrêtez l’entraînement et consultez.',
    ],
    references: [OMS, CDC],
    disciplines: ['toutes'],
    niveaux: ['regulier', 'confirme', 'competition'],
    exigence: 'lecture',
    forfaitMinimum: 'plus',
    relectureProfessionnelle: true,
  },
  {
    id: 'nutrition-autour-effort',
    titre: 'Manger et boire autour de l’effort',
    resume:
      'Des repères généraux existent pour les glucides et l’hydratation. Ils ne sont ni un plan personnel ni un avis médical. Relecture professionnelle requise.',
    etapes: [
      'Avant une séance longue, un apport de glucides dans les heures qui précèdent est souvent décrit dans les guides.',
      'Au-delà d’environ une heure, beaucoup de guides décrivent un apport de glucides pendant l’effort.',
      'Boire vise à limiter une perte excessive, sans boire plus que ce que l’on perd.',
    ],
    lecons: [
      'Les calculateurs du site affichent des fourchettes publiées, avec leur domaine de validité.',
      'Une maladie, un traitement, une grossesse, une allergie ou un trouble alimentaire : aucun calcul n’est proposé.',
      'La validation par une ou un nutritionniste est requise avant toute mise en avant commerciale.',
    ],
    references: [ACSM, ACSM_EAU],
    disciplines: ['toutes'],
    niveaux: ['regulier', 'confirme', 'competition'],
    exigence: 'lecture',
    forfaitMinimum: 'plus',
    relectureProfessionnelle: true,
  },
  {
    id: 'preparation-physique',
    titre: 'Préparation physique générale',
    resume:
      'Le renforcement et la mobilité peuvent accompagner la course. Aucun exercice n’est prescrit ici pour une blessure. Relecture professionnelle requise.',
    etapes: [
      'Deux séances courtes de renforcement dans la semaine sont un repère souvent cité, pas une obligation.',
      'Un exercice douloureux n’est pas « à forcer ».',
      'La charge de renforcement s’ajoute à celle de la course : elle compte dans la fatigue de la semaine.',
    ],
    lecons: [
      'Les mouvements lents et contrôlés valent mieux qu’une série trop lourde mal exécutée.',
      'Cette leçon ne remplace pas un bilan avec un professionnel de la préparation physique ou de la santé.',
      'Les vidéos de démonstration ne sont pas tournées : elles demandent une production humaine.',
    ],
    references: [OMS, CDC],
    disciplines: ['toutes'],
    niveaux: ['confirme', 'competition'],
    exigence: 'lecture',
    forfaitMinimum: 'performance',
    relectureProfessionnelle: true,
  },
  {
    id: 'preparation-mentale',
    titre: 'Préparer sa tête avant une séance ou une course',
    resume:
      'L’attention, le découpage de l’effort et le droit de ralentir font partie de la préparation. Ce n’est pas un suivi psychologique. Relecture professionnelle requise.',
    etapes: [
      'Découper une séance en parties plus courtes peut rendre l’effort plus lisible.',
      'Ralentir ou s’arrêter reste une décision permise, surtout si un signal d’alerte apparaît.',
      'Cette leçon n’est ni une thérapie ni un avis sur l’anxiété ou la santé mentale.',
    ],
    lecons: [
      'Se rappeler le but de la séance aide à ne pas transformer chaque sortie en compétition.',
      'La comparaison avec les autres n’est pas un outil de l’Académie : aucun classement n’y est tenu.',
      'Une détresse, une idée noire ou une anxiété qui empêche de vivre : demandez de l’aide humaine, pas un module.',
    ],
    references: [OMS],
    disciplines: ['toutes'],
    niveaux: ['confirme', 'competition'],
    exigence: 'lecture',
    forfaitMinimum: 'performance',
    relectureProfessionnelle: true,
  },
];

export const LECONS_PARCOURS_EN: Readonly<
  Record<string, Pick<LeconAcademie, 'titre' | 'resume' | 'etapes' | 'lecons' | 'references'>>
> = {
  'technique-cadence': {
    titre: 'Watching your stride without forcing it',
    resume:
      'Cadence, posture and stride length can be observed. No single target fits everyone. Professional review required.',
    etapes: [
      'Cadence is the number of steps per minute. It changes with height, speed and terrain.',
      'A change is made in small steps, one item at a time.',
      'Pain that grows during a run is not a technique detail: stop and ask for health advice.',
    ],
    lecons: [
      'Many road runners sit around 160 to 180 steps per minute, without that being a standard.',
      'Comparing cadence with your own runs is more useful than copying a number seen elsewhere.',
      'This lesson is neither a diagnosis nor a rehabilitation plan.',
    ],
    references: [
      { titre: 'CDC — Physical Activity Guidelines for Adults', url: CDC.url },
      { titre: 'WHO — Guidelines on physical activity and sedentary behaviour', url: OMS.url },
    ],
  },
  'echauffement-retour': {
    titre: 'Warm-up and cool-down',
    resume: 'A few easier minutes before and after a session help the body switch gears. Professional review required.',
    etapes: [
      'The warm-up starts slower than the main part of the session.',
      'The cool-down lowers effort gradually, without an improvised final sprint.',
      'These minutes count in the duration logged if you actually ran them.',
    ],
    lecons: [
      'A warm-up does not need to be long before an easy run.',
      'Forced cold stretching is not presented here as a requirement.',
      'If you feel faint, have chest pain or unusual breathlessness, stop and seek care.',
    ],
    references: [
      { titre: 'CDC — Physical Activity Guidelines for Adults', url: CDC.url },
      { titre: 'WHO — Guidelines on physical activity and sedentary behaviour', url: OMS.url },
    ],
  },
  'recuperation-generale': {
    titre: 'Leaving time to recover',
    resume:
      'Progress comes from a load followed by recovery. Sleep, easier days and warning signs all count. Professional review required.',
    etapes: [
      'An easier week every three or four weeks is a practical cue, not a law.',
      'Fatigue that does not ease after two easier days deserves attention.',
      'This lesson makes no diagnosis and does not replace health advice.',
    ],
    lecons: [
      'Sleep is part of recovery, as much as easier days.',
      'Stacking hard sessions without a drop in load raises the risk of overload.',
      'Lasting pain, fever or feeling unwell: stop training and seek care.',
    ],
    references: [
      { titre: 'WHO — Guidelines on physical activity and sedentary behaviour', url: OMS.url },
      { titre: 'CDC — Physical Activity Guidelines for Adults', url: CDC.url },
    ],
  },
  'nutrition-autour-effort': {
    titre: 'Eating and drinking around exercise',
    resume:
      'General cues exist for carbohydrate and hydration. They are neither a personal plan nor medical advice. Professional review required.',
    etapes: [
      'Before a long session, carbohydrate in the hours before is often described in published guides.',
      'Beyond about one hour, many guides describe carbohydrate during exercise.',
      'Drinking aims to limit an excessive loss, without drinking more than you lose.',
    ],
    lecons: [
      'The site calculators show published ranges, with their validity domain.',
      'Illness, treatment, pregnancy, allergy or an eating disorder: no calculation is offered.',
      'Review by a sports dietitian is required before any commercial promotion.',
    ],
    references: [
      { titre: 'ACSM / AND / DC — Nutrition and Athletic Performance, 2016', url: ACSM.url },
      { titre: 'ACSM — Exercise and Fluid Replacement, 2007', url: ACSM_EAU.url },
    ],
  },
  'preparation-physique': {
    titre: 'General physical preparation',
    resume:
      'Strength and mobility work can accompany running. No exercise is prescribed here for an injury. Professional review required.',
    etapes: [
      'Two short strength sessions in a week are a commonly cited cue, not a requirement.',
      'A painful exercise is not something to push through.',
      'Strength load adds to running load: it counts in the fatigue of the week.',
    ],
    lecons: [
      'Slow, controlled movements beat a set that is too heavy and poorly done.',
      'This lesson does not replace an assessment with a strength or health professional.',
      'Demonstration videos have not been filmed: they need human production.',
    ],
    references: [
      { titre: 'WHO — Guidelines on physical activity and sedentary behaviour', url: OMS.url },
      { titre: 'CDC — Physical Activity Guidelines for Adults', url: CDC.url },
    ],
  },
  'preparation-mentale': {
    titre: 'Preparing your focus before a session or a race',
    resume:
      'Attention, splitting the effort and the right to slow down are part of preparation. This is not psychological care. Professional review required.',
    etapes: [
      'Splitting a session into shorter parts can make the effort easier to read.',
      'Slowing down or stopping remains allowed, especially if a warning sign appears.',
      'This lesson is neither therapy nor advice about anxiety or mental health.',
    ],
    lecons: [
      'Remembering the aim of the session helps avoid turning every run into a race.',
      'Comparing yourself with others is not an Academy tool: no ranking is kept.',
      'Distress, dark thoughts or anxiety that blocks daily life: seek human help, not a module.',
    ],
    references: [{ titre: 'WHO — Guidelines on physical activity and sedentary behaviour', url: OMS.url }],
  },
};

export const PARCOURS_FORMATION = [
  { id: 'debutant', modules: ['technique-cadence', 'echauffement-retour'] },
  { id: 'intermediaire', modules: ['recuperation-generale', 'nutrition-autour-effort'] },
  { id: 'avance', modules: ['preparation-physique', 'preparation-mentale'] },
] as const;
