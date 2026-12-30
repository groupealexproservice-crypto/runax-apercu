/**
 * Contrat des huit moteurs, écrit une seule fois : ce que chacun lit, ce qu'il rend, sa formule, sa couverture minimale,
 * pourquoi il s'abstient et ce qu'il ne sait pas. Trois lecteurs en dépendent :
 * - tests/unit/sci04-contrat-moteurs.test.ts joue chaque moteur avec et sans chaque entrée ; une ligne fausse ici échoue ;
 * - docs/science/fiches-huit-moteurs.md en est tiré ;
 * - la page Intelligence y prend le mot « observé », « estimé » ou « recommandé » de chaque chiffre.
 *
 * `lib/science/contrat.ts` décrit une lecture (valeur, état, unité) ; les unités viennent de là. Aucun moteur n'est déclaré
 * terminé ni validé scientifiquement.
 */
import type { UniteLecture } from '@/lib/science/contrat';
import type { CodeFacteur } from './facteurs';
import { PONDERATION_SCORE } from './performance-score';
import { VERSIONS_MOTEURS } from './version';

export const IDS_MOTEURS = [
  'intelligence',
  'performance-score',
  'recovery-index',
  'adaptive-training',
  'digital-athlete',
  'race-predictor',
  'risk-monitor',
  'data-hub',
] as const;

export type IdMoteur = (typeof IDS_MOTEURS)[number];

export type EtatMoteur = 'non_construit' | 'incomplet' | 'insuffisant';

/** Enveloppe de l'ancien assemblage (`assemblage.ts`), que seuls des tests appellent encore. */
export interface FicheMoteur {
  id: IdMoteur;
  version: 1;
  etat: EtatMoteur;
  termine: false;
}

export interface Bilingue {
  fr: string;
  en: string;
}

/**
 * Ce qu'est une valeur rendue. Observée : notée au journal ou au profil, déclarée ou mesurée par un test, puis comptée,
 * additionnée, résumée par une médiane ou comparée, sans modèle. Estimée : calculée par une formule ou un classement.
 * Recommandation : proposée à la personne, jamais appliquée.
 */
export type NatureSortie = 'observee' | 'estimee' | 'recommandation';

export type UniteMoteur =
  UniteLecture | 'jour' | 'min' | 'sur-5' | 'sur-10' | 'sur-100' | 'part' | 'texte' | 'oui-non' | 'liste';

export type ProvenanceEntree =
  | 'journal'
  | 'profil'
  | 'bilan'
  | 'test'
  | 'journal-ou-test'
  | 'course-visee'
  | 'seances-prevues'
  | 'accord'
  | 'calcul';

interface DescriptionEntree {
  cle: string;
  nom: Bilingue;
  unite: UniteMoteur;
  provenance: ProvenanceEntree;
}

/** Obligatoire : sans elle, le moteur s'abstient et rend ce motif. Facultative : il répond, et `sans` dit ce qui change. */
export type EntreeMoteur = DescriptionEntree &
  ({ obligatoire: true; motif: CodeFacteur } | { obligatoire: false; sans: Bilingue });

export interface SortieMoteur {
  /** Chemin de la valeur dans l'objet rendu par le moteur ; pour les signaux, leur code. */
  cle: string;
  nom: Bilingue;
  unite: UniteMoteur;
  nature: NatureSortie;
}

/** Publications citées par le dépôt (docs/science/formules-huit-moteurs.md). Les articles n'ont pas été relus. */
export const SOURCES_MOTEURS = {
  'riegel-1981': 'Riegel PS. Athletic records and human endurance. American Scientist, 1981.',
  'foster-1998':
    'Foster C. Monitoring training in athletes with reference to overtraining syndrome. Med Sci Sports Exerc, 1998.',
  'foster-2001': 'Foster C et coll. A new approach to monitoring exercise training. J Strength Cond Res, 2001.',
  'gabbett-2016': 'Gabbett TJ. The training-injury prevention paradox. Br J Sports Med, 2016.',
  'impellizzeri-2020':
    'Impellizzeri FM et coll. Acute:chronic workload ratio: conceptual issues and fundamental pitfalls. Int J Sports Physiol Perform, 2020.',
} as const;

export interface FormuleMoteur {
  texte: Bilingue;
  /** `null` : choix du projet, sans étude à l'appui, à revoir par une personne qualifiée. */
  source: keyof typeof SOURCES_MOTEURS | null;
}

export interface ContratMoteur {
  nom: string;
  fichier: string;
  version: number;
  affirme: Bilingue;
  entrees: readonly EntreeMoteur[];
  /** Ce qui n'entre jamais dans le calcul, même présent dans le journal. */
  ecarte: Bilingue;
  formules: readonly FormuleMoteur[];
  couverture: Bilingue;
  /** Motifs rendus quand le moteur ne répond pas, ou pas entièrement. */
  abstentions: readonly CodeFacteur[];
  /** Motifs rendus avec une réponse. */
  motifs: readonly CodeFacteur[];
  sorties: readonly SortieMoteur[];
  limites: readonly Bilingue[];
}

const dit = (fr: string, en: string): Bilingue => ({ fr, en });

const exige = (
  cle: string,
  nom: Bilingue,
  unite: UniteMoteur,
  provenance: ProvenanceEntree,
  motif: CodeFacteur,
): EntreeMoteur => ({ cle, nom, unite, provenance, obligatoire: true, motif });

const accepte = (
  cle: string,
  nom: Bilingue,
  unite: UniteMoteur,
  provenance: ProvenanceEntree,
  sans: Bilingue,
): EntreeMoteur => ({ cle, nom, unite, provenance, obligatoire: false, sans });

const rend = <const Cle extends string>(cle: Cle, nom: Bilingue, unite: UniteMoteur, nature: NatureSortie) => {
  return { cle, nom, unite, nature };
};

const publiee = (source: keyof typeof SOURCES_MOTEURS, fr: string, en: string): FormuleMoteur => ({
  texte: dit(fr, en),
  source,
});
const choisie = (fr: string, en: string): FormuleMoteur => ({ texte: dit(fr, en), source: null });

const NOMS = {
  date: dit('Jour de la course', 'Day of the run'),
  distance: dit('Distance courue', 'Distance run'),
  duree: dit('Durée courue', 'Time run'),
  effort: dit('Effort ressenti, de 1 à 10', 'Perceived effort, from 1 to 10'),
  chargeRecente: dit('Charge des 7 derniers jours', 'Load over the last 7 days'),
  chargePrecedente: dit('Charge des 7 jours d’avant', 'Load over the 7 days before'),
  joursSansSeance: dit('Jours depuis la dernière course', 'Days since the last run'),
  strava: dit('Sorties Strava laissées de côté', 'Strava runs left out'),
  terrainVise: dit('Terrain de la course visée', 'Target race terrain'),
} as const;
const TERRAIN_NON_COMPARE = dit(
  'Le terrain n’est pas comparé, et rien ne le signale.',
  'Terrain is not compared, and nothing flags it.',
);

const ECARTE_COURSES = dit(
  'Les sorties Strava, les doublons, les autres sports et les dates futures.',
  'Strava runs, duplicates, other sports and future dates.',
);
const CHOIX_DU_PROJET = dit(
  'Les seuils et les nombres sans source sont un choix du projet, à revoir par une personne qualifiée.',
  'Thresholds and numbers without a source are a project choice, to be reviewed by a qualified person.',
);
const CHARGE_FOSTER = publiee(
  'foster-2001',
  'Charge d’une course = effort ressenti × minutes, arrondie. Charge d’une période = somme des charges, connue seulement si chaque course a son effort et sa durée.',
  'Load of a run = perceived effort × minutes, rounded. Load of a period = sum of the loads, known only when every run has its effort and duration.',
);
const RAPPORT_DES_CHARGES = publiee(
  'gabbett-2016',
  'Rapport des charges = charge de 7 jours ÷ (charge de 28 jours ÷ 4).',
  'Load ratio = 7-day load ÷ (28-day load ÷ 4).',
);
const pourCent = (poids: number) => Math.round(100 * poids);

const PERFORMANCE_SCORE = {
  nom: 'Performance Score',
  fichier: 'lib/intelligence/performance-score.ts',
  version: VERSIONS_MOTEURS.performance,
  affirme: dit(
    'Un indice de 0 à 100 qui décrit surtout la régularité du journal de course sur 28 jours.',
    'An index from 0 to 100 that mostly describes how regular the running log is over 28 days.',
  ),
  entrees: [
    exige('journal.date', NOMS.date, 'jour', 'journal', 'journal-insuffisant'),
    exige('journal.distanceM', NOMS.distance, 'm', 'journal', 'journal-insuffisant'),
    exige('journal.dureeS', NOMS.duree, 's', 'journal', 'donnees-score-partielles'),
    exige('journal.rpe', NOMS.effort, 'sur-10', 'journal', 'donnees-score-partielles'),
  ],
  ecarte: ECARTE_COURSES,
  formules: [
    CHARGE_FOSTER,
    choisie(
      `Six composantes de 0 à 1 : régularité ${pourCent(PONDERATION_SCORE.regularite)} % (courses sur 28 jours ÷ 12, au plus 1), progression ${pourCent(PONDERATION_SCORE.progression)} % (0,5 + écart de distance entre les deux quinzaines ÷ deux fois la première), performance ${pourCent(PONDERATION_SCORE.performance)} % (1 avec une course de 3 km, sinon 0,3), endurance ${pourCent(PONDERATION_SCORE.endurance)} % (1 avec une course de 15 km, sinon 0,4), qualité ${pourCent(PONDERATION_SCORE.qualite)} % (1 si chaque effort est noté), tolérance ${pourCent(PONDERATION_SCORE.tolerance)} % (0,3 si la charge monte de plus de 30 % d’une quinzaine à l’autre, sinon 1).`,
      `Six components from 0 to 1: consistency ${pourCent(PONDERATION_SCORE.regularite)}% (runs over 28 days ÷ 12, at most 1), progress ${pourCent(PONDERATION_SCORE.progression)}% (0.5 + distance gap between the two fortnights ÷ twice the first), performance ${pourCent(PONDERATION_SCORE.performance)}% (1 with a 3 km run, otherwise 0.3), endurance ${pourCent(PONDERATION_SCORE.endurance)}% (1 with a 15 km run, otherwise 0.4), quality ${pourCent(PONDERATION_SCORE.qualite)}% (1 when every effort is recorded), tolerance ${pourCent(PONDERATION_SCORE.tolerance)}% (0.3 when load rises by more than 30% between fortnights, otherwise 1).`,
    ),
  ],
  couverture: dit(
    'Trois courses sur 28 jours, dont une avant et une pendant les 14 derniers jours, chacune avec sa durée et son effort ressenti. Confiance élevée à partir de huit courses.',
    'Three runs over 28 days, with one before and one during the last 14 days, each with its duration and perceived effort. High confidence from eight runs.',
  ),
  abstentions: ['journal-insuffisant', 'donnees-score-partielles'],
  motifs: [
    'regularite-partielle',
    'progression-volume',
    'effort-recent',
    'effort-3km-absent',
    'endurance-longue',
    'endurance-absente',
    'qualite-rpe',
    'tolerance-hausse',
    'tolerance-stable',
    'niveau-indetermine',
    'niveau-debutant',
    'niveau-regulier',
    'niveau-avance',
  ],
  sorties: [
    rend('valeur', dit('Score', 'Score'), 'sur-100', 'estimee'),
    rend('composantes.regularite', dit('Régularité', 'Consistency'), 'part', 'estimee'),
    rend('composantes.progression', dit('Progression', 'Progress'), 'part', 'estimee'),
    rend('composantes.performance', dit('Performance', 'Performance'), 'part', 'estimee'),
    rend('composantes.endurance', dit('Endurance', 'Endurance'), 'part', 'estimee'),
    rend('composantes.qualite', dit('Qualité', 'Quality'), 'part', 'estimee'),
    rend('composantes.tolerance', dit('Tolérance', 'Tolerance'), 'part', 'estimee'),
    rend('confiance', dit('Confiance', 'Confidence'), 'texte', 'estimee'),
    rend('niveau', dit('Niveau de pratique', 'Practice level'), 'texte', 'estimee'),
    rend('seances28', dit('Courses lues sur 28 jours', 'Runs read over 28 days'), 'nombre', 'observee'),
  ],
  limites: [
    dit(
      '« Performance » ne mesure aucune vitesse : une course de 3 km suffit, quelle que soit son allure.',
      '“Performance” measures no speed: a 3 km run is enough, whatever its pace.',
    ),
    dit(
      'Quand il s’affiche, le score va de 31 à 100, et « Qualité » y vaut toujours ses 10 points : elle ne distingue personne.',
      'When shown, the score runs from 31 to 100, and “Quality” always counts for its full 10 points: it sets no one apart.',
    ),
    dit(
      'Un volume qui double d’une quinzaine à l’autre fait monter le score de 3 points : 10 gagnés en progression, 7 perdus en tolérance.',
      'Volume that doubles from one fortnight to the next raises the score by 3 points: 10 gained in progress, 7 lost in tolerance.',
    ),
    dit(
      'Sans course de 15 km, le score perd 9 points, même pour une personne qui prépare un 1 500 m.',
      'Without a 15 km run, the score loses 9 points, even for someone training for 1,500 m.',
    ),
    dit(
      'Il ne mesure ni la forme ni la santé, et ne lit ni la discipline ni les tests validés.',
      'It measures neither fitness nor health, and reads neither the discipline nor validated tests.',
    ),
    CHOIX_DU_PROJET,
  ],
} as const satisfies ContratMoteur;

const RECOVERY_INDEX = {
  nom: 'Recovery Index',
  fichier: 'lib/intelligence/recovery-index.ts',
  version: VERSIONS_MOTEURS.recuperation,
  affirme: dit(
    'Un indice de récupération tiré du dernier bilan déclaré, comparé aux bilans précédents de la même personne.',
    'A recovery index drawn from the latest reported check-in, compared with the same person’s previous check-ins.',
  ),
  entrees: [
    exige(
      'accord',
      dit('Accord « récupération »', '“Recovery” consent'),
      'oui-non',
      'accord',
      'accord-recuperation-absent',
    ),
    exige('bilan.date', dit('Jour du bilan', 'Day of the check-in'), 'jour', 'bilan', 'aucun-bilan'),
    exige(
      'bilan.fatigue',
      dit('Fatigue déclarée, de 1 à 5', 'Reported fatigue, from 1 to 5'),
      'sur-5',
      'bilan',
      'donnees-recuperation-partielles',
    ),
    exige(
      'bilan.sommeilMin',
      dit('Durée de sommeil déclarée', 'Reported sleep duration'),
      'min',
      'bilan',
      'donnees-recuperation-partielles',
    ),
    exige(
      'bilan.qualiteSommeil',
      dit('Qualité de sommeil déclarée, de 1 à 5', 'Reported sleep quality, from 1 to 5'),
      'sur-5',
      'bilan',
      'donnees-recuperation-partielles',
    ),
    accepte(
      'bilans.precedents',
      dit('Bilans des jours précédents', 'Check-ins from previous days'),
      'liste',
      'bilan',
      dit(
        'Aucune référence personnelle : des repères communs à tous servent, et la confiance devient insuffisante.',
        'No personal reference: common markers are used, and confidence becomes insufficient.',
      ),
    ),
    accepte(
      'chargeRecente',
      NOMS.chargeRecente,
      'points-foster',
      'calcul',
      dit(
        'Une hausse de charge ne se voit pas, et la confiance ne dépasse pas « moyenne ».',
        'A load increase goes unseen, and confidence stays at “moderate” at most.',
      ),
    ),
    accepte(
      'chargePrecedente',
      NOMS.chargePrecedente,
      'points-foster',
      'calcul',
      dit(
        'Une hausse de charge ne se voit pas, et la confiance ne dépasse pas « moyenne ».',
        'A load increase goes unseen, and confidence stays at “moderate” at most.',
      ),
    ),
  ],
  ecarte: dit(
    'Les bilans datés d’après le jour lu et les valeurs hors échelle. Aucun bilan n’est lu sans accord.',
    'Check-ins dated after the day read and out-of-scale values. No check-in is read without consent.',
  ),
  formules: [
    CHARGE_FOSTER,
    choisie(
      'Départ à 50. Fatigue : − 15 au-dessus de la moyenne personnelle de plus de 0,5, sinon − 12 à 4 ou 5, sinon + 8. Sommeil : − 12 sous la moyenne personnelle de plus de 30 minutes, sinon + 10 dès 7 heures. Qualité : − 8 à 1 ou 2, + 4 à 4 ou 5. Charge en hausse de plus de 30 % d’une semaine à l’autre : − 10.',
      'Starts at 50. Fatigue: −15 when more than 0.5 above the personal average, otherwise −12 at 4 or 5, otherwise +8. Sleep: −12 when more than 30 minutes below the personal average, otherwise +10 from 7 hours. Quality: −8 at 1 or 2, +4 at 4 or 5. Load up by more than 30% from one week to the next: −10.',
    ),
  ],
  couverture: dit(
    'L’accord, et un bilan avec fatigue, durée et qualité du sommeil. Confiance moyenne à partir de deux bilans d’avant, élevée à partir de cinq si les deux charges sont connues.',
    'Consent, and a check-in with fatigue, sleep duration and sleep quality. Moderate confidence from two previous check-ins, high from five when both loads are known.',
  ),
  abstentions: ['accord-recuperation-absent', 'aucun-bilan', 'bilan-sans-mesure', 'donnees-recuperation-partielles'],
  motifs: [
    'fatigue-au-dessus-de-la-reference',
    'fatigue-declaree-forte',
    'fatigue-dans-la-reference',
    'sommeil-sous-la-reference',
    'sommeil-suffisant',
    'qualite-sommeil-faible',
    'qualite-sommeil-bonne',
    'charge-en-hausse',
  ],
  sorties: [
    rend('valeur', dit('Indice', 'Index'), 'sur-100', 'estimee'),
    rend('confiance', dit('Confiance', 'Confidence'), 'texte', 'estimee'),
    rend('dateBilan', dit('Jour du bilan lu', 'Day of the check-in read'), 'jour', 'observee'),
  ],
  limites: [
    dit('L’indice va de 5 à 72, jamais jusqu’à 100.', 'The index runs from 5 to 72, never up to 100.'),
    dit(
      'Il ne lit que des déclarations : ni fréquence cardiaque, ni variabilité, ni mesure physiologique.',
      'It reads statements only: no heart rate, no variability, no physiological measurement.',
    ),
    dit(
      'Dès le premier bilan, un nombre s’affiche sans référence personnelle ; la confiance est alors insuffisante.',
      'From the first check-in, a number is shown without a personal reference; confidence is then insufficient.',
    ),
    CHOIX_DU_PROJET,
  ],
} as const satisfies ContratMoteur;

const ADAPTIVE_TRAINING = {
  nom: 'Adaptive Training',
  fichier: 'lib/intelligence/adaptatif.ts',
  version: VERSIONS_MOTEURS.adaptatif,
  affirme: dit(
    'Propose de reprendre, de récupérer ou d’alléger, ou dit qu’aucune adaptation n’est proposée. Ne modifie rien.',
    'Suggests returning gradually, recovering or easing off, or says that no adaptation is proposed. Changes nothing.',
  ),
  entrees: [
    exige('joursSansSeance', NOMS.joursSansSeance, 'jour', 'journal', 'derniere-course-inconnue'),
    exige(
      'seancesManquees',
      dit('Séances prévues sans course, sur 14 jours', 'Planned sessions without a run, over 14 days'),
      'nombre',
      'seances-prevues',
      'seances-prevues-inconnues',
    ),
    exige('chargeRecente', NOMS.chargeRecente, 'points-foster', 'calcul', 'charge-non-comparable'),
    exige('chargePrecedente', NOMS.chargePrecedente, 'points-foster', 'calcul', 'charge-non-comparable'),
    accepte(
      'fatigueDeclaree',
      dit('Fatigue déclarée aujourd’hui, de 1 à 5', 'Fatigue reported today, from 1 to 5'),
      'sur-5',
      'bilan',
      dit(
        'La règle de la fatigue ne joue pas, et la réponse le dit.',
        'The fatigue rule does not apply, and the answer says so.',
      ),
    ),
    accepte(
      'niveau',
      dit('Niveau de pratique', 'Practice level'),
      'texte',
      'calcul',
      dit(
        'La phrase d’allègement ne s’adapte pas à un début de pratique ; la proposition est la même.',
        'The easing sentence is not adapted to early practice; the suggestion is the same.',
      ),
    ),
  ],
  ecarte: ECARTE_COURSES,
  formules: [
    CHARGE_FOSTER,
    choisie(
      'La première règle vraie l’emporte : dix jours ou plus sans course ; fatigue de 4 ou 5 ; charge en hausse de plus de 30 % d’une semaine à l’autre ; deux séances prévues ou plus sans course en 14 jours.',
      'The first rule that holds wins: ten days or more without a run; fatigue of 4 or 5; load up by more than 30% from one week to the next; two or more planned sessions without a run in 14 days.',
    ),
  ],
  couverture: dit(
    'La date de la dernière course, le compte des séances prévues et les charges de deux semaines. Une règle déjà vraie n’attend pas les données des suivantes.',
    'The date of the last run, the count of planned sessions and the loads of two weeks. A rule that already holds does not wait for the data of the next ones.',
  ),
  abstentions: ['derniere-course-inconnue', 'seances-prevues-inconnues', 'charge-non-comparable'],
  motifs: [
    'reprise-apres-interruption',
    'fatigue-declaree-forte',
    'charge-hausse',
    'seances-prevues-manquees',
    'fatigue-non-declaree',
  ],
  sorties: [
    rend('code', dit('Proposition', 'Suggestion'), 'texte', 'recommandation'),
    rend('base.joursSansSeance', NOMS.joursSansSeance, 'jour', 'observee'),
    rend(
      'base.seancesManquees',
      dit('Séances prévues sans course', 'Planned sessions without a run'),
      'nombre',
      'observee',
    ),
    rend('base.fatigueDeclaree', dit('Fatigue du jour', 'Fatigue today'), 'sur-5', 'observee'),
    rend('base.chargeRecente', NOMS.chargeRecente, 'points-foster', 'estimee'),
    rend('base.chargePrecedente', NOMS.chargePrecedente, 'points-foster', 'estimee'),
  ],
  limites: [
    dit(
      'Une séance prévue faite avec Strava seulement compte comme manquée : ces sorties ne sont pas lues.',
      'A planned session recorded with Strava only counts as missed: those runs are not read.',
    ),
    dit(
      'Ni le contenu ni l’intensité des séances prévues ne sont lus : seule leur date compte.',
      'Neither the content nor the intensity of planned sessions is read: only their date counts.',
    ),
    dit(
      'Une reprise proposée n’est pas une promesse de retour à la charge d’avant, ni un avis médical.',
      'A suggested return is not a promise to regain previous load, nor medical advice.',
    ),
    CHOIX_DU_PROJET,
  ],
} as const satisfies ContratMoteur;

const DIGITAL_ATHLETE = {
  nom: 'Digital Athlete',
  fichier: 'lib/intelligence/athlete-numerique.ts',
  version: VERSIONS_MOTEURS.athlete,
  affirme: dit(
    'Un portrait statistique : distances, allure médiane, dernier test validé et niveau de pratique sur 28 jours.',
    'A statistical picture: distances, median pace, latest validated test and practice level over 28 days.',
  ),
  entrees: [
    exige('journal.date', NOMS.date, 'jour', 'journal', 'niveau-indetermine'),
    exige('journal.distanceM', NOMS.distance, 'm', 'journal', 'niveau-indetermine'),
    exige(
      'journal.sport',
      dit('Activité notée « course »', 'Activity recorded as “run”'),
      'texte',
      'journal',
      'niveau-indetermine',
    ),
    accepte(
      'journal.dureeS',
      NOMS.duree,
      's',
      'journal',
      dit(
        'Pas d’allure médiane ; le niveau ne regarde plus que la distance.',
        'No median pace; the level then looks at distance only.',
      ),
    ),
    accepte(
      'tests',
      dit('Tests validés par une personne', 'Tests validated by a person'),
      'liste',
      'test',
      dit('Pas de dernier test dans le portrait.', 'No latest test in the picture.'),
    ),
    accepte(
      'discipline',
      dit('Discipline du profil', 'Discipline in the profile'),
      'texte',
      'profil',
      dit('Pas de discipline dans le portrait.', 'No discipline in the picture.'),
    ),
    accepte(
      'objectif',
      dit('Objectif du profil', 'Goal in the profile'),
      'texte',
      'profil',
      dit('Pas d’objectif dans le portrait.', 'No goal in the picture.'),
    ),
  ],
  ecarte: dit(
    'Les sorties Strava, les doublons, les autres sports, les dates futures et une sortie sans activité notée.',
    'Strava runs, duplicates, other sports, future dates and a session with no recorded activity.',
  ),
  formules: [
    choisie(
      'Sommes des distances sur 7 jours, 28 jours et tout le journal ; médiane des allures sur 28 jours.',
      'Sums of distances over 7 days, 28 days and the whole log; median pace over 28 days.',
    ),
    choisie(
      'Niveau sur 28 jours : indéterminé sous trois courses ; début de pratique sous 20 km ou au-delà de 6:30 par km ; pratique avancée dès 60 km à 4:30 par km ou plus vite ; pratique régulière sinon.',
      'Level over 28 days: undetermined under three runs; early practice under 20 km or slower than 6:30 per km; advanced practice from 60 km at 4:30 per km or faster; regular practice otherwise.',
    ),
  ],
  couverture: dit(
    'Une course pour les sommes, une course avec sa durée pour l’allure, trois courses sur 28 jours pour le niveau.',
    'One run for the sums, one run with its duration for the pace, three runs over 28 days for the level.',
  ),
  abstentions: ['niveau-indetermine', 'tests-contradictoires'],
  motifs: ['niveau-debutant', 'niveau-regulier', 'niveau-avance', 'strava-exclu', 'doublon-ignore'],
  sorties: [
    rend('seancesJournal', dit('Courses du journal', 'Runs in the log'), 'nombre', 'observee'),
    rend('metresConnus', dit('Distance de tout le journal', 'Distance of the whole log'), 'm', 'observee'),
    rend('metres7', dit('Distance sur 7 jours', 'Distance over 7 days'), 'm', 'observee'),
    rend('metres28', dit('Distance sur 28 jours', 'Distance over 28 days'), 'm', 'observee'),
    rend('allureMedianeSKm', dit('Allure médiane sur 28 jours', 'Median pace over 28 days'), 's/km', 'observee'),
    rend(
      'dernierTestValide.date',
      dit('Jour du dernier test validé', 'Day of the latest validated test'),
      'jour',
      'observee',
    ),
    rend('dernierTestValide.distanceM', dit('Distance du test', 'Test distance'), 'm', 'observee'),
    rend('dernierTestValide.dureeS', dit('Durée du test', 'Test time'), 's', 'observee'),
    rend('discipline', dit('Discipline', 'Discipline'), 'texte', 'observee'),
    rend('objectif', dit('Objectif', 'Goal'), 'texte', 'observee'),
    rend('stravaExclues', NOMS.strava, 'nombre', 'observee'),
    rend('niveau', dit('Niveau de pratique', 'Practice level'), 'texte', 'estimee'),
  ],
  limites: [
    dit(
      'Le niveau ignore l’âge, le sexe, le terrain et le dénivelé : un coureur de sentier peut être mal classé.',
      'The level ignores age, sex, terrain and elevation: a trail runner may be misclassified.',
    ),
    dit(
      'Du profil, seuls la discipline et l’objectif sont lus : ni le volume visé, ni les disponibilités, ni l’historique.',
      'From the profile, only the discipline and the goal are read: not the target volume, the availability or the history.',
    ),
    dit(
      'Ce portrait n’est pas un double biologique : il décrit un journal, pas un corps.',
      'This picture is not a biological twin: it describes a log, not a body.',
    ),
    CHOIX_DU_PROJET,
  ],
} as const satisfies ContratMoteur;

const RACE_PREDICTOR = {
  nom: 'Race Predictor',
  fichier: 'lib/intelligence/prediction-course.ts',
  version: VERSIONS_MOTEURS.course,
  affirme: dit(
    'Une estimation du temps sur la distance visée, avec une fourchette, à partir d’un seul effort déjà couru.',
    'An estimate of the time over the target distance, with a range, from a single effort already run.',
  ),
  entrees: [
    exige(
      'distanceCibleM',
      dit('Distance de la course visée', 'Target race distance'),
      'm',
      'course-visee',
      'cible-absente',
    ),
    exige('effort.distanceM', NOMS.distance, 'm', 'journal-ou-test', 'effort-absent'),
    exige('effort.dureeS', NOMS.duree, 's', 'journal-ou-test', 'effort-absent'),
    exige('effort.date', NOMS.date, 'jour', 'journal-ou-test', 'effort-absent'),
    accepte(
      'tests',
      dit('Tests validés par une personne', 'Tests validated by a person'),
      'liste',
      'test',
      dit(
        'L’estimation part de la course du journal qui vaut le meilleur temps sur 10 km.',
        'The estimate starts from the logged run worth the best time over 10 km.',
      ),
    ),
    accepte(
      'effort.deniveleM',
      dit('Dénivelé de cet effort', 'Elevation of that effort'),
      'm',
      'journal',
      dit(
        'La confiance ne baisse pas : un dénivelé inconnu n’est pas signalé.',
        'Confidence does not drop: unknown elevation is not flagged.',
      ),
    ),
    accepte(
      'effort.terrain',
      dit('Terrain de cet effort', 'Terrain of that effort'),
      'texte',
      'journal',
      TERRAIN_NON_COMPARE,
    ),
    accepte('terrainVise', NOMS.terrainVise, 'texte', 'course-visee', TERRAIN_NON_COMPARE),
    accepte(
      'joursSansSeance',
      NOMS.joursSansSeance,
      'jour',
      'journal',
      dit('La confiance baisse, et la raison est écrite.', 'Confidence drops, and the reason is written.'),
    ),
  ],
  ecarte: dit(
    'Les sorties Strava, les doublons, les autres sports, les dates futures, un effort de moins de 1 500 m ou hors de 2:30 à 12:00 par km, et le test de vitesse critique.',
    'Strava runs, duplicates, other sports, future dates, an effort under 1,500 m or outside 2:30 to 12:00 per km, and the critical speed test.',
  ),
  formules: [
    publiee(
      'riegel-1981',
      'T2 = T1 × (D2 ÷ D1)^1,06. T1 et D1 : temps et distance de l’effort ; D2 : distance visée.',
      'T2 = T1 × (D2 ÷ D1)^1.06. T1 and D1: time and distance of the effort; D2: target distance.',
    ),
    choisie(
      'Fourchette : ± 3 % si la distance visée va de la moitié au double de celle de l’effort, ± 6 % sinon, ± 8 % si l’effort a plus de 90 jours.',
      'Range: ±3% when the target is between half and twice the effort’s distance, ±6% otherwise, ±8% when the effort is older than 90 days.',
    ),
    choisie(
      'Confiance élevée, sauf si une raison écrite la baisse à moyenne.',
      'High confidence, unless a written reason lowers it to moderate.',
    ),
  ],
  couverture: dit(
    'Une distance visée, et un test validé ou une course d’au moins 1 500 m entre 2:30 et 12:00 par km.',
    'A target distance, and a validated test or a run of at least 1,500 m between 2:30 and 12:00 per km.',
  ),
  abstentions: [
    'cible-absente',
    'effort-absent',
    'effort-trop-court',
    'allure-invraisemblable',
    'strava-exclu',
    'doublon-ignore',
    'tests-contradictoires',
  ],
  motifs: [
    'prediction-riegel',
    'test-valide-prefere',
    'effort-ancien',
    'distance-eloignee',
    'effort-moins-de-3km',
    'effort-avec-denivele',
    'terrain-different',
    'interruption-inconnue',
    'reprise-confiance-baisse',
  ],
  sorties: [
    rend('estimeS', dit('Temps estimé', 'Estimated time'), 's', 'estimee'),
    rend('basS', dit('Bas de la fourchette', 'Low end of the range'), 's', 'estimee'),
    rend('hautS', dit('Haut de la fourchette', 'High end of the range'), 's', 'estimee'),
    rend('marge', dit('Demi-largeur de la fourchette', 'Half-width of the range'), 'part', 'estimee'),
    rend('confiance', dit('Confiance', 'Confidence'), 'texte', 'estimee'),
    rend('distanceCibleM', dit('Distance visée', 'Target distance'), 'm', 'observee'),
    rend('effort.distanceM', dit('Distance de l’effort', 'Distance of the effort'), 'm', 'observee'),
    rend('effort.dureeS', dit('Temps de l’effort', 'Time of the effort'), 's', 'observee'),
    rend('effort.date', dit('Jour de l’effort', 'Day of the effort'), 'jour', 'observee'),
    rend('effort.deniveleM', dit('Dénivelé de l’effort', 'Elevation of the effort'), 'm', 'observee'),
    rend('effort.terrain', dit('Terrain de l’effort', 'Terrain of the effort'), 'texte', 'observee'),
    rend('terrainVise', NOMS.terrainVise, 'texte', 'observee'),
  ],
  limites: [
    dit(
      'La formule suppose la même forme et les mêmes conditions. Dénivelé, météo et terrain ne changent pas le temps calculé.',
      'The formula assumes the same fitness and the same conditions. Elevation, weather and terrain do not change the calculated time.',
    ),
    dit(
      'Le dénivelé de la course visée n’est pas demandé, et un test validé n’a pas de terrain noté : une différence peut passer inaperçue.',
      'The target race’s elevation is not asked for, and a validated test has no recorded terrain: a difference may go unnoticed.',
    ),
    dit(
      'La fourchette est illustrative : ce n’est pas un intervalle statistique, et la confiance n’est pas une chance de réussir.',
      'The range is illustrative: it is not a statistical interval, and confidence is not a chance of success.',
    ),
    dit(
      'Une sortie facile peut servir d’effort si le journal n’a rien de mieux : l’estimation est alors lente.',
      'An easy run may serve as the effort when the log has nothing better: the estimate is then slow.',
    ),
    CHOIX_DU_PROJET,
  ],
} as const satisfies ContratMoteur;

const RISK_MONITOR = {
  nom: 'Risk Monitor',
  fichier: 'lib/intelligence/risque.ts',
  version: VERSIONS_MOTEURS.risque,
  affirme: dit(
    'Huit signaux indépendants sur la charge, l’effort, la fatigue et l’allure. Aucun total, aucune probabilité.',
    'Eight independent signals on load, effort, fatigue and pace. No total, no probability.',
  ),
  entrees: [
    exige('journal.date', NOMS.date, 'jour', 'journal', 'derniere-course-inconnue'),
    exige('journal.distanceM', NOMS.distance, 'm', 'journal', 'derniere-course-inconnue'),
    exige('journal.dureeS', NOMS.duree, 's', 'journal', 'charge-non-comparable'),
    exige('journal.rpe', NOMS.effort, 'sur-10', 'journal', 'charge-non-comparable'),
    exige(
      'fatigueDeclaree',
      dit('Fatigue déclarée aujourd’hui, de 1 à 5', 'Fatigue reported today, from 1 to 5'),
      'sur-5',
      'bilan',
      'fatigue-non-declaree',
    ),
  ],
  ecarte: ECARTE_COURSES,
  formules: [
    CHARGE_FOSTER,
    RAPPORT_DES_CHARGES,
    publiee(
      'impellizzeri-2020',
      'Ce rapport est contesté comme prédicteur de blessure : le signal le dit.',
      'This ratio is disputed as an injury predictor: the signal says so.',
    ),
    publiee(
      'foster-1998',
      'Monotonie = moyenne ÷ écart type des sept charges quotidiennes.',
      'Monotony = mean ÷ standard deviation of the seven daily loads.',
    ),
    choisie(
      'Seuils : charge en hausse de plus de 30 % ; deux courses à 8 ou plus d’effort ressenti ; fatigue de 4 ou 5 ; rapport au-dessus de 1,5 ; dix jours sans course ; monotonie de 2 ou plus ; allure médiane plus lente de plus de 8 % ; moins de 28 jours de journal.',
      'Thresholds: load up by more than 30%; two runs at a perceived effort of 8 or more; fatigue of 4 or 5; ratio above 1.5; ten days without a run; monotony of 2 or more; median pace slower by more than 8%; fewer than 28 days of log.',
    ),
  ],
  couverture: dit(
    'Chaque signal a la sienne : deux semaines de charges connues pour la hausse, une course notée chaque jour pour la monotonie (7 jours) et le rapport (28 jours), deux courses de chaque côté pour l’allure. Ce qui n’a pas pu être vérifié est nommé.',
    'Each signal has its own: two weeks of known loads for the increase, a logged run every day for monotony (7 days) and the ratio (28 days), two runs on each side for pace. What could not be checked is named.',
  ),
  abstentions: [
    'charge-non-comparable',
    'efforts-non-notes',
    'fatigue-non-declaree',
    'charge-quotidienne-incomplete',
    'derniere-course-inconnue',
    'charges-identiques',
    'allure-non-comparable',
  ],
  motifs: [
    'historique-court',
    'charge-hausse',
    'rpe-eleve',
    'fatigue-declaree',
    'acwr-eleve',
    'reprise-apres-interruption',
    'monotonie-elevee',
    'allure-ralentie',
  ],
  sorties: [
    rend('historique-court', dit('Journal de moins de 28 jours', 'Log of fewer than 28 days'), 'oui-non', 'observee'),
    rend('charge-hausse', dit('Charge en hausse', 'Load increase'), 'oui-non', 'estimee'),
    rend('rpe-eleve', dit('Efforts élevés répétés', 'Repeated high efforts'), 'oui-non', 'observee'),
    rend('fatigue-declaree', dit('Fatigue forte déclarée', 'High fatigue reported'), 'oui-non', 'observee'),
    rend('acwr-eleve', dit('Rapport des charges élevé', 'High load ratio'), 'oui-non', 'estimee'),
    rend('reprise-apres-interruption', dit('Interruption', 'Break'), 'oui-non', 'observee'),
    rend('monotonie-elevee', dit('Monotonie élevée', 'High monotony'), 'oui-non', 'estimee'),
    rend('allure-ralentie', dit('Allure ralentie', 'Slower pace'), 'oui-non', 'observee'),
  ],
  limites: [
    dit(
      'L’absence de signal ne rassure sur rien, et aucun signal ne prédit une blessure.',
      'The absence of a signal is no assurance, and no signal predicts an injury.',
    ),
    dit(
      'Sept charges quotidiennes égales n’ont pas de monotonie calculable, alors que c’est la semaine la plus monotone.',
      'Seven equal daily loads have no calculable monotony, although that is the most monotonous week.',
    ),
    dit(
      'Un seul jour sans course notée empêche la monotonie et le rapport des charges : la plupart des journaux n’en auront pas.',
      'A single day without a logged run prevents monotony and the load ratio: most logs will have neither.',
    ),
    dit(
      'Les antécédents de blessure ne sont pas lus : le produit ne les demande pas.',
      'Injury history is not read: the product does not ask for it.',
    ),
    CHOIX_DU_PROJET,
  ],
} as const satisfies ContratMoteur;

const DATA_HUB = {
  nom: 'Data Hub',
  fichier: 'lib/intelligence/hub.ts',
  version: VERSIONS_MOTEURS.hub,
  affirme: dit(
    'Ce que contient le journal : nombre de sorties, totaux, première et dernière dates, et d’où elles viennent.',
    'What the log contains: number of sessions, totals, first and latest dates, and where they come from.',
  ),
  entrees: [
    exige('sorties.distanceM', dit('Distance de la sortie', 'Session distance'), 'm', 'journal', 'distance-inconnue'),
    exige('sorties.dureeS', dit('Durée de la sortie', 'Session duration'), 's', 'journal', 'duree-inconnue'),
    accepte(
      'sorties.date',
      dit('Jour de la sortie', 'Day of the session'),
      'jour',
      'journal',
      dit('Pas de première ni de dernière date.', 'No first or latest date.'),
    ),
  ],
  ecarte: dit(
    'Les sorties Strava et les dates futures. Les doublons sont comptés à part, hors des totaux. Toutes les activités comptent, pas seulement la course.',
    'Strava activities and future dates. Duplicates are counted separately, outside the totals. All activities count, not only running.',
  ),
  formules: [
    choisie(
      'Sommes des distances et des durées, comptes par origine. Deux sorties du même jour, à 50 m et 60 s près, comptent pour une.',
      'Sums of distances and durations, counts by origin. Two sessions on the same day, within 50 m and 60 s, count as one.',
    ),
  ],
  couverture: dit(
    'Une sortie. Un total n’existe que si toutes les sorties retenues ont cette mesure.',
    'One session. A total exists only when every session kept has that measurement.',
  ),
  abstentions: ['distance-inconnue', 'duree-inconnue'],
  motifs: ['hub-unites', 'strava-exclu', 'doublon-ignore'],
  sorties: [
    rend('seances', dit('Sorties lues', 'Sessions read'), 'nombre', 'observee'),
    rend('seancesRetenues', dit('Sorties dans les totaux', 'Sessions in the totals'), 'nombre', 'observee'),
    rend('doublons', dit('Doublons écartés', 'Duplicates left out'), 'nombre', 'observee'),
    rend('metres', dit('Distance totale', 'Total distance'), 'm', 'observee'),
    rend('dureeS', dit('Durée totale', 'Total duration'), 's', 'observee'),
    rend('premiere', dit('Première sortie', 'First session'), 'jour', 'observee'),
    rend('derniere', dit('Dernière sortie', 'Latest session'), 'jour', 'observee'),
    rend('sources.saisie', dit('Sorties saisies', 'Sessions typed in'), 'nombre', 'observee'),
    rend('sources.fichier', dit('Sorties venues d’un fichier', 'Sessions from a file'), 'nombre', 'observee'),
    rend('sources.autre', dit('Sorties d’une autre origine', 'Sessions from another origin'), 'nombre', 'observee'),
    rend('stravaExclues', NOMS.strava, 'nombre', 'observee'),
  ],
  limites: [
    dit('Aucune montre n’est reliée directement.', 'No watch is connected directly.'),
    dit(
      'L’historique des corrections n’est pas gardé : le hub lit la dernière version de chaque sortie.',
      'The history of corrections is not kept: the hub reads the latest version of each session.',
    ),
    dit(
      'Une distance de zéro est lue comme une distance manquante.',
      'A distance of zero is read as a missing distance.',
    ),
  ],
} as const satisfies ContratMoteur;

const INTELLIGENCE = {
  nom: 'Intelligence',
  fichier: 'lib/intelligence/moteur.ts',
  version: VERSIONS_MOTEURS.intelligence,
  affirme: dit(
    'Réunit les sept autres lectures d’un même jour et y ajoute la charge et la distance des 7 derniers jours.',
    'Brings together the seven other readings for one day and adds the load and distance of the last 7 days.',
  ),
  entrees: [
    exige('journal.date', NOMS.date, 'jour', 'journal', 'journal-insuffisant'),
    exige('journal.distanceM', NOMS.distance, 'm', 'journal', 'journal-insuffisant'),
    exige('journal.dureeS', NOMS.duree, 's', 'journal', 'charges-partielles'),
    exige('journal.rpe', NOMS.effort, 'sur-10', 'journal', 'charges-partielles'),
    accepte(
      'accordRecuperation',
      dit('Accord « récupération »', '“Recovery” consent'),
      'oui-non',
      'accord',
      dit(
        'Aucun bilan n’est lu : pas d’indice de récupération, pas de fatigue du jour.',
        'No check-in is read: no recovery index, no fatigue today.',
      ),
    ),
    accepte(
      'bilans',
      dit('Bilans de récupération', 'Recovery check-ins'),
      'liste',
      'bilan',
      dit('Pas d’indice de récupération ni de fatigue du jour.', 'No recovery index and no fatigue today.'),
    ),
    accepte(
      'distanceCibleM',
      dit('Distance de la course visée', 'Target race distance'),
      'm',
      'course-visee',
      dit('Pas d’estimation de course.', 'No race estimate.'),
    ),
    accepte('terrainVise', NOMS.terrainVise, 'texte', 'course-visee', TERRAIN_NON_COMPARE),
    accepte(
      'tests',
      dit('Tests validés par une personne', 'Tests validated by a person'),
      'liste',
      'test',
      dit('L’estimation part du journal.', 'The estimate starts from the log.'),
    ),
    accepte(
      'seancesManquees',
      dit('Séances prévues sans course, sur 14 jours', 'Planned sessions without a run, over 14 days'),
      'nombre',
      'seances-prevues',
      dit(
        'Pas de réponse d’Adaptive Training quand aucune règle précédente ne joue.',
        'No Adaptive Training answer when no earlier rule applies.',
      ),
    ),
    accepte(
      'discipline',
      dit('Discipline du profil', 'Discipline in the profile'),
      'texte',
      'profil',
      dit('Pas de discipline dans le portrait.', 'No discipline in the picture.'),
    ),
    accepte(
      'objectif',
      dit('Objectif du profil', 'Goal in the profile'),
      'texte',
      'profil',
      dit('Pas d’objectif dans le portrait.', 'No goal in the picture.'),
    ),
  ],
  ecarte: ECARTE_COURSES,
  formules: [CHARGE_FOSTER, RAPPORT_DES_CHARGES],
  couverture: dit(
    'Une course sur 7 jours avec sa durée et son effort ressenti. Chaque autre lecture garde sa propre couverture.',
    'One run over 7 days with its duration and perceived effort. Every other reading keeps its own coverage.',
  ),
  abstentions: ['journal-insuffisant', 'charges-partielles'],
  // Ceux du score et de l'estimation, tels que leurs moteurs les rendent.
  motifs: [
    'strava-exclu',
    'donnees-score-partielles',
    ...PERFORMANCE_SCORE.motifs,
    'cible-absente',
    'effort-absent',
    'tests-contradictoires',
    ...RACE_PREDICTOR.motifs,
  ],
  sorties: [
    rend('metres7', dit('Distance sur 7 jours', 'Distance over 7 days'), 'm', 'observee'),
    rend('seances7', dit('Courses sur 7 jours', 'Runs over 7 days'), 'nombre', 'observee'),
    rend('derniere.date', dit('Jour de la dernière course', 'Day of the last run'), 'jour', 'observee'),
    rend('derniere.distanceM', dit('Distance de la dernière course', 'Distance of the last run'), 'm', 'observee'),
    rend('stravaExclues', NOMS.strava, 'nombre', 'observee'),
    rend('charge7Connues', dit('Courses de 7 jours avec charge', 'Runs over 7 days with a load'), 'nombre', 'observee'),
    rend(
      'charge7Inconnues',
      dit('Courses de 7 jours sans charge', 'Runs over 7 days without a load'),
      'nombre',
      'observee',
    ),
    rend('charge7Sources.manuelles', dit('Courses saisies, 7 jours', 'Runs typed in, 7 days'), 'nombre', 'observee'),
    rend('charge7Sources.importees', dit('Courses importées, 7 jours', 'Imported runs, 7 days'), 'nombre', 'observee'),
    rend('charge7Sources.stravaExclues', dit('Sorties Strava de 7 jours', 'Strava runs, 7 days'), 'nombre', 'observee'),
    rend('charge7Sources.doublonsIgnores', dit('Doublons de 7 jours', 'Duplicates, 7 days'), 'nombre', 'observee'),
    rend('charge7', NOMS.chargeRecente, 'points-foster', 'estimee'),
    rend('charge28', dit('Charge des 28 derniers jours', 'Load over the last 28 days'), 'points-foster', 'estimee'),
    rend('acwr', dit('Rapport des charges', 'Load ratio'), 'ratio', 'estimee'),
  ],
  limites: [
    dit(
      'N’ajoute aucune formule aux autres moteurs et n’applique rien : il réunit et il explique.',
      'Adds no formula to the other engines and applies nothing: it gathers and explains.',
    ),
    dit(
      '« Hausse de charge » ne regarde pas la même période partout : deux quinzaines pour le score, deux semaines ailleurs. Un même journal peut être stable pour l’un et en hausse pour les autres.',
      '“Load increase” does not look at the same period everywhere: two fortnights for the score, two weeks elsewhere. The same log may be stable for one and rising for the others.',
    ),
    dit(
      'Une charge partielle s’affiche avec son état, mais n’entre dans aucune comparaison.',
      'A partial load is shown with its state, but enters no comparison.',
    ),
  ],
} as const satisfies ContratMoteur;

export const CONTRATS_MOTEURS = {
  intelligence: INTELLIGENCE,
  'performance-score': PERFORMANCE_SCORE,
  'recovery-index': RECOVERY_INDEX,
  'adaptive-training': ADAPTIVE_TRAINING,
  'digital-athlete': DIGITAL_ATHLETE,
  'race-predictor': RACE_PREDICTOR,
  'risk-monitor': RISK_MONITOR,
  'data-hub': DATA_HUB,
} as const satisfies Record<IdMoteur, ContratMoteur>;

/** Clés des valeurs qu'un moteur rend, d'après son contrat. */
export type CleSortie<Id extends IdMoteur> = (typeof CONTRATS_MOTEURS)[Id]['sorties'][number]['cle'];

/** Une valeur d'après le contrat : son nom et sa nature. L'écran ne les écrit jamais lui-même. */
export function sortieDe<Id extends IdMoteur>(id: Id, cle: CleSortie<Id>): SortieMoteur {
  const sorties: readonly SortieMoteur[] = CONTRATS_MOTEURS[id].sorties;
  const sortie = sorties.find((s) => s.cle === cle);
  if (!sortie) throw new Error(`Valeur absente du contrat : ${id}, ${cle}`);
  return sortie;
}
