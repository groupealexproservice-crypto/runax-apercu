/**
 * Registre des méthodes déjà utilisées par le produit.
 * Chaque fiche dit la définition, la formule, les limites et la date de révision.
 * Aucune méthode n'est présentée comme un diagnostic.
 */

export interface MethodeScientifique {
  id: string;
  nom: string;
  definition: string;
  formule: string;
  version: string;
  hypotheses: string;
  limites: string;
  incertitude: string;
  source: string;
  reviseLe: string;
}

export const METHODES: readonly MethodeScientifique[] = [
  {
    id: 'riegel-1981',
    nom: 'Prédiction de Riegel',
    definition: 'Estimation d’un temps sur une autre distance, à partir d’un effort déjà couru.',
    formule: 'T2 = T1 × (D2 / D1)^1,06',
    version: '1',
    hypotheses: 'Forme et conditions comparables. Distance source et cible strictement positives.',
    limites: 'Ce n’est pas un chrono promis. L’écart grandit quand les distances sont éloignées.',
    incertitude: 'Fourchette de 3 % si le rapport des distances est entre 0,5 et 2, sinon 6 %.',
    source: 'lib/domain/riegel.ts',
    reviseLe: '2026-12-26',
  },
  {
    id: 'charge-rpe',
    nom: 'Charge de séance',
    definition: 'Charge interne d’une séance à partir de l’effort ressenti et de la durée.',
    formule: 'RPE × minutes, RPE de 1 à 10',
    version: '1',
    hypotheses: 'Le RPE est déclaré par l’athlète. Sans RPE, la charge reste inconnue.',
    limites: 'Une charge isolée ne dit pas si la séance était adaptée.',
    incertitude: 'Dépend de la déclaration. Une valeur absente n’est pas un zéro.',
    source: 'lib/domain/charge.ts',
    reviseLe: '2026-12-26',
  },
  {
    id: 'monotonie-foster',
    nom: 'Monotonie de Foster',
    definition: 'Rapport entre la charge moyenne et l’écart des charges quotidiennes sur 7 jours.',
    formule: 'moyenne / écart-type des 7 charges quotidiennes',
    version: '1',
    hypotheses: 'Au moins 3 jours avec une charge notée, et un écart non nul.',
    limites: 'Moins de 3 jours, ou charges identiques : le calcul est refusé.',
    incertitude: 'Indicateur de régularité, pas une mesure de fatigue physiologique.',
    source: 'lib/domain/fenetres.ts',
    reviseLe: '2026-12-26',
  },
  {
    id: 'acwr-journal',
    nom: 'Rapport semaine / moyenne de 28 jours',
    definition: 'Compare la charge des 7 derniers jours à la semaine moyenne des 28 jours.',
    formule: 'charge 7 jours / (charge 28 jours / 4)',
    version: '1',
    hypotheses: '28 jours réels de journal, charge chronique strictement positive.',
    limites: 'Ce rapport n’est pas un prédicteur fiable de blessure. Il ne doit pas être lu seul.',
    incertitude: 'Historique court ou charge nulle : aucune valeur.',
    source: 'lib/domain/fenetres.ts',
    reviseLe: '2026-12-26',
  },
  {
    id: 'passages-allure-constante',
    nom: 'Passages à allure constante',
    definition: 'Temps de passage estimés pour un objectif de course.',
    formule: 'allure = objectif / distance ; cumul arrondi à la seconde',
    version: '1',
    hypotheses: 'Allure constante sur toute la distance.',
    limites: 'Estimation, pas une mesure. Le résultat saisi reste la mesure.',
    incertitude: 'Ne tient pas compte du relief, du vent ni des variations d’allure.',
    source: 'lib/performance-lab/race.ts',
    reviseLe: '2026-12-26',
  },
];

export function methodeParId(id: string): MethodeScientifique | null {
  return METHODES.find((methode) => methode.id === id) ?? null;
}
