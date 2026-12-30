/**
 * Objectifs d'une personne : une course ou un but personnel, sa date, sa priorité et ce qu'il en a été. Fonctions pures :
 * l'instant vient de l'appelant, et chaque jour se lit dans le fuseau du lieu de l'objectif.
 */
import type { Locale } from '@/lib/i18n/locales';
import { duration } from './activite-fusion';
import { formaterKm } from './formats';
import { estFuseau, jourDans } from './fuseaux';
import { DISTANCES_RECORD, nomDeDistance } from './records';
import { DISTANCES_COURSE_LAB } from './saisie-lab';
import {
  DISTANCE_MAX_KM,
  DUREE_MAX_S,
  estTerrain,
  lireNombre,
  NOTES_MAX,
  TITRE_MAX,
  type SportSortie,
  type TerrainSortie,
} from './sorties';
import { estDateIso, nettoyerTexte } from './validation';

export const NATURES_OBJECTIF = ['course', 'personnel'] as const;
export type NatureObjectif = (typeof NATURES_OBJECTIF)[number];
/** A : ce qui guide la saison ; B : une étape importante ; C : une course d'entraînement ou pour le plaisir. */
export const PRIORITES_OBJECTIF = ['A', 'B', 'C'] as const;
export type PrioriteObjectif = (typeof PRIORITES_OBJECTIF)[number];
/** « couru » veut dire terminé : une course courue, ou un but personnel réalisé. */
export const ETATS_OBJECTIF = ['prevu', 'couru', 'abandonne'] as const;
export type EtatObjectif = (typeof ETATS_OBJECTIF)[number];

/** Objectifs par compte, terminés compris : borne contre un envoi en boucle. */
export const OBJECTIFS_MAX = 200;
export const TITRE_OBJECTIF_MAX = TITRE_MAX;
export const NOTE_OBJECTIF_MAX = NOTES_MAX;
/** Une course d'avant le journal peut entrer dans la liste, et de là au passeport. */
export const DATE_OBJECTIF_MIN = '1950-01-01';
/** Un objectif se fixe jusqu'à la fin de la cinquième année qui suit. */
export const ANNEES_D_AVANCE = 5;

/** Ce que la personne écrit. */
export interface ChampsObjectif {
  nature: NatureObjectif;
  /** Vide pour une course sans nom : elle se montre alors sous sa distance. */
  titre: string;
  date: string;
  /** Fuseau du lieu : le compte à rebours change de jour à minuit, heure de ce lieu. */
  fuseau: string;
  distanceM: number | null;
  priorite: PrioriteObjectif;
  objectifS: number | null;
  terrain: TerrainSortie | null;
  note: string;
}

export interface Objectif extends ChampsObjectif {
  id: string;
  etat: EtatObjectif;
  /** Temps écrit par la personne. Celui d'une sortie reliée ne se recopie pas : il se lit dans le journal. */
  resultatS: number | null;
  sortieId: string | null;
}

/** Distances proposées ; toute autre s'écrit en kilomètres. */
export const DISTANCES_COURSE = DISTANCES_RECORD.filter((distance) => distance.metres >= 5000);
export const AUTRE_DISTANCE = 'autre';

export const CHAMPS_OBJECTIF = [
  'nature',
  'titre',
  'date',
  'fuseau',
  'distance',
  'autreDistance',
  'priorite',
  'temps',
  'terrain',
  'note',
] as const;
export type ObjectifSaisi = Readonly<Record<(typeof CHAMPS_OBJECTIF)[number], string>>;
/** Raison d'un refus ; son texte est dans lib/i18n/textes/objectifs.ts. */
export type ErreurSaisie =
  | 'choix'
  | 'titreAbsent'
  | 'titreLong'
  | 'date'
  | 'dateLointaine'
  | 'distanceAbsente'
  | 'distance'
  | 'temps'
  | 'tempsImpossible'
  | 'tempsSansDistance'
  | 'noteLongue';
export type ErreursObjectif = Partial<Record<keyof ObjectifSaisi, ErreurSaisie>>;

/** Écritures courantes du semi et du marathon, en mètres : la même course ne s'appelle pas de deux façons. */
const ECRITURES_USUELLES: Readonly<Record<number, number>> = {
  21_097: 21_097.5,
  21_098: 21_097.5,
  21_100: 21_097.5,
  42_200: 42_195,
};
/** La distance officielle derrière une écriture courante ; les autres restent telles quelles. */
export const distanceUsuelle = (metres: number): number => ECRITURES_USUELLES[metres] ?? metres;

/** Distance choisie, en mètres ; null sans distance, undefined si les kilomètres écrits ne se lisent pas. */
function lireDistance(choix: string, autre: string): number | null | undefined {
  if (choix === '') return null;
  if (choix !== AUTRE_DISTANCE) return DISTANCES_COURSE.find((distance) => String(distance.metres) === choix)?.metres;
  const km = lireNombre(autre);
  if (km === null || km > DISTANCE_MAX_KM) return undefined;
  const metres = Math.round(km * 1000);
  return metres < 1 ? undefined : distanceUsuelle(metres);
}

/**
 * 40 km/h de moyenne : personne n'a couru aussi vite, même sur 100 m. Un temps en dessous est une erreur d'écriture, le
 * plus souvent « 1:45 » (1 minute 45) pour 1 heure 45.
 */
const ALLURE_IMPOSSIBLE_S_KM = 90;

/** Temps d'une course (« 45:00 », « 3:45:00 ») en secondes ; null s'il est vide, ou la raison du refus. */
export function lireTempsDeCourse(
  saisie: string,
  distanceM: number | null,
): number | null | 'temps' | 'tempsImpossible' | 'tempsSansDistance' {
  if (saisie.trim() === '') return null;
  if (distanceM === null) return 'tempsSansDistance';
  let secondes: number;
  try {
    secondes = duration(saisie);
  } catch {
    return 'temps';
  }
  if (secondes > DUREE_MAX_S) return 'temps';
  return secondes * 1000 < ALLURE_IMPOSSIBLE_S_KM * distanceM ? 'tempsImpossible' : secondes;
}

/** Lit un objectif saisi : ses champs, ou une raison de refus par champ. */
export function lireObjectif(
  saisie: ObjectifSaisi,
  maintenant: Date,
): { champs: ChampsObjectif } | { erreurs: ErreursObjectif } {
  const erreurs: ErreursObjectif = {};
  const nature = NATURES_OBJECTIF.find((valeur) => valeur === saisie.nature);
  if (!nature) erreurs.nature = 'choix';
  const priorite = PRIORITES_OBJECTIF.find((valeur) => valeur === saisie.priorite);
  if (!priorite) erreurs.priorite = 'choix';
  const terrain = saisie.terrain === '' ? null : saisie.terrain;
  if (terrain !== null && !estTerrain(terrain)) erreurs.terrain = 'choix';

  const titre = nettoyerTexte(saisie.titre);
  if ([...titre].length > TITRE_OBJECTIF_MAX) erreurs.titre = 'titreLong';
  else if (titre === '' && nature === 'personnel') erreurs.titre = 'titreAbsent';
  const note = nettoyerTexte(saisie.note, true);
  if ([...note].length > NOTE_OBJECTIF_MAX) erreurs.note = 'noteLongue';

  const fuseau = saisie.fuseau.trim();
  const fuseauConnu = estFuseau(fuseau);
  if (!fuseauConnu) erreurs.fuseau = 'choix';
  const date = saisie.date.trim();
  if (!estDateIso(date) || date < DATE_OBJECTIF_MIN) erreurs.date = 'date';
  else if (fuseauConnu && date > dateObjectifMax(maintenant, fuseau)) erreurs.date = 'dateLointaine';

  const distanceM = lireDistance(saisie.distance, saisie.autreDistance);
  if (distanceM === undefined) {
    if (saisie.distance === AUTRE_DISTANCE) erreurs.autreDistance = 'distance';
    else erreurs.distance = 'choix';
  } else if (distanceM === null && nature === 'course') erreurs.distance = 'distanceAbsente';
  // Une distance refusée se corrige d'abord : le temps n'est jugé que sur une distance connue.
  const temps = distanceM === undefined ? null : lireTempsDeCourse(saisie.temps, distanceM);
  if (typeof temps === 'string' && !(temps === 'tempsSansDistance' && erreurs.distance)) erreurs.temps = temps;

  if (Object.keys(erreurs).length > 0 || !nature || !priorite || distanceM === undefined || typeof temps === 'string') {
    return { erreurs };
  }
  return {
    champs: {
      nature,
      titre,
      date,
      fuseau,
      distanceM,
      priorite,
      objectifS: temps,
      terrain: estTerrain(terrain) ? terrain : null,
      note,
    },
  };
}

export function dateObjectifMax(maintenant: Date, fuseau: string): string {
  return `${Number(jourDans(maintenant, fuseau).slice(0, 4)) + ANNEES_D_AVANCE}-12-31`;
}

/** Un objectif remis dans les champs du formulaire. */
export function saisieDepuis(objectif: ChampsObjectif, temps: (secondes: number) => string): ObjectifSaisi {
  const { distanceM } = objectif;
  const proposee = DISTANCES_COURSE.some((distance) => distance.metres === distanceM);
  return {
    nature: objectif.nature,
    titre: objectif.titre,
    date: objectif.date,
    fuseau: objectif.fuseau,
    distance: distanceM === null ? '' : proposee ? String(distanceM) : AUTRE_DISTANCE,
    autreDistance: distanceM === null || proposee ? '' : String(distanceM / 1000),
    priorite: objectif.priorite,
    temps: objectif.objectifS === null ? '' : temps(objectif.objectifS),
    terrain: objectif.terrain ?? '',
    note: objectif.note,
  };
}

/** « Semi-marathon », « Marathon », ou les kilomètres : « 12,5 km ». */
export function libelleDistance(distanceM: number, langue: Locale): string {
  const nommee = DISTANCES_COURSE.find((distance) => distance.metres === distanceM);
  return nommee ? nomDeDistance(nommee.id, langue) : `${formaterKm(distanceM, langue)} km`;
}

/** Nom à montrer : celui que la personne a écrit, sinon sa distance (« Course de 10 km », « Marathon »). */
export function nomObjectif({ titre, distanceM }: Pick<Objectif, 'titre' | 'distanceM'>, langue: Locale): string {
  if (titre !== '' || distanceM === null) return titre;
  const distance = libelleDistance(distanceM, langue);
  if (!distance.endsWith(' km')) return distance;
  return langue === 'en' ? `${distance} race` : `Course de ${distance}`;
}

const JOUR_MS = 86_400_000;

/** Jours de calendrier de `debut` à `fin` ; négatif si `fin` est avant. Un changement d'heure n'y change rien. */
export function joursEntreDates(debut: string, fin: string): number {
  return Math.round((Date.parse(`${fin}T00:00:00Z`) - Date.parse(`${debut}T00:00:00Z`)) / JOUR_MS);
}

/** Jours avant la date, comptés au lieu de l'objectif : 0 le jour même, négatif ensuite. */
export function joursRestants({ date, fuseau }: Pick<Objectif, 'date' | 'fuseau'>, maintenant: Date): number {
  return joursEntreDates(jourDans(maintenant, fuseau), date);
}

/** Une course se termine à partir de son jour ; un but personnel peut être réalisé avant sa date. */
export function peutSeConclure(objectif: Pick<Objectif, 'nature' | 'date' | 'fuseau'>, maintenant: Date): boolean {
  return objectif.nature === 'personnel' || joursRestants(objectif, maintenant) <= 0;
}

const parDate = (a: Pick<Objectif, 'date'>, b: Pick<Objectif, 'date'>) =>
  a.date < b.date ? -1 : a.date > b.date ? 1 : 0;

export interface ObjectifsRanges<T> {
  /** Du plus proche au plus lointain. */
  aVenir: T[];
  /** Prévus, date passée : un résultat ou un abandon est attendu. */
  aConclure: T[];
  termines: T[];
  abandonnes: T[];
}

/** Range les objectifs par ce qu'ils attendent de la personne. */
export function rangerObjectifs<T extends Objectif>(objectifs: readonly T[], maintenant: Date): ObjectifsRanges<T> {
  const croissants = [...objectifs].sort(parDate);
  const recents = [...objectifs].sort((a, b) => parDate(b, a));
  const passe = (objectif: T) => joursRestants(objectif, maintenant) < 0;
  return {
    aVenir: croissants.filter((o) => o.etat === 'prevu' && !passe(o)),
    aConclure: recents.filter((o) => o.etat === 'prevu' && passe(o)),
    termines: recents.filter((o) => o.etat === 'couru'),
    abandonnes: recents.filter((o) => o.etat === 'abandonne'),
  };
}

/** Prochaine course à venir : la plus proche ; le même jour, la priorité la plus haute. */
export function prochaineCourse<T extends Objectif>(objectifs: readonly T[], maintenant: Date): T | null {
  return (
    objectifs
      .filter((o) => o.nature === 'course' && o.etat === 'prevu' && joursRestants(o, maintenant) >= 0)
      .sort((a, b) => parDate(a, b) || a.priorite.localeCompare(b.priorite))[0] ?? null
  );
}

/** Vrai si ces deux courses n'en sont qu'une : même jour, même distance, et même nom ou un nom resté vide. */
export function memeCourse(a: ChampsObjectif, b: ChampsObjectif): boolean {
  return (
    a.nature === 'course' &&
    b.nature === 'course' &&
    a.date === b.date &&
    a.distanceM === b.distanceM &&
    (a.titre === '' || b.titre === '' || a.titre.localeCompare(b.titre, 'fr', { sensitivity: 'base' }) === 0)
  );
}

// --- Course visée du laboratoire de performance (table lab_courses) ---

/** Ce que le laboratoire garde d'une course. Il n'en suit qu'une, et n'a ni nom, ni priorité, ni note. */
export interface CourseSuivie {
  date: string;
  distanceM: number;
  objectifS: number | null;
  resultatS: number | null;
}

/**
 * Course que suit le laboratoire : la prochaine course A, parmi les distances qu'il connaît ; sans elle, la dernière
 * passée, qu'il compare à son objectif. Une course B ou C, un but personnel ou un abandon ne l'alimentent jamais.
 */
export function courseDuLaboratoire<T extends Objectif>(objectifs: readonly T[], maintenant: Date): T | null {
  const suivies = objectifs.filter(
    (o) =>
      o.nature === 'course' &&
      o.priorite === 'A' &&
      o.etat !== 'abandonne' &&
      DISTANCES_COURSE_LAB.some((distance) => distance === o.distanceM),
  );
  const prochaines = suivies.filter((o) => o.etat === 'prevu' && joursRestants(o, maintenant) >= 0);
  return prochaines.sort(parDate)[0] ?? suivies.sort((a, b) => parDate(b, a))[0] ?? null;
}

type Reprise = Omit<Objectif, 'id'>;

/** L'objectif qui représente la course visée du laboratoire : même jour et même distance, une priorité A d'abord. */
export function objectifDeLaCourse(
  objectifs: readonly Objectif[],
  { date, distanceM }: Pick<CourseSuivie, 'date' | 'distanceM'>,
): Objectif | null {
  const memes = objectifs.filter((o) => o.nature === 'course' && o.date === date && o.distanceM === distanceM);
  return memes.find((o) => o.priorite === 'A' && o.etat !== 'abandonne') ?? memes[0] ?? null;
}

/**
 * Ce que la course visée du laboratoire apporte à la liste. Personne ne la retape, et rien ne s'en perd :
 * - aucun objectif ne la porte : elle en devient un, de priorité A (`id` null) ;
 * - un objectif la porte, mais le laboratoire a été modifié depuis : ses valeurs, plus récentes, sont reprises ;
 * - sinon, `champs` est vide.
 */
export function repriseDuLaboratoire(
  objectifs: readonly Objectif[],
  { date, distanceM, objectifS, resultatS }: CourseSuivie,
  fuseau: string,
): { id: null; champs: Reprise } | { id: string; champs: Partial<Reprise> } {
  const porteur = objectifDeLaCourse(objectifs, { date, distanceM });
  if (!porteur) {
    return {
      id: null,
      champs: {
        nature: 'course',
        titre: '',
        date,
        fuseau,
        distanceM,
        priorite: 'A',
        objectifS,
        terrain: null,
        note: '',
        etat: resultatS === null ? 'prevu' : 'couru',
        resultatS,
        sortieId: null,
      },
    };
  }
  const champs: Partial<Reprise> = {};
  if (porteur.priorite !== 'A') champs.priorite = 'A';
  if (porteur.objectifS !== objectifS) champs.objectifS = objectifS;
  if (porteur.resultatS !== resultatS) champs.resultatS = resultatS;
  // Un résultat retiré dans le laboratoire rouvre la course, sauf si une sortie reliée dit encore qu'elle est courue.
  const retire = porteur.resultatS !== null && resultatS === null && porteur.sortieId === null;
  const etat = resultatS !== null ? 'couru' : porteur.etat === 'abandonne' || retire ? 'prevu' : porteur.etat;
  if (porteur.etat !== etat) champs.etat = etat;
  return { id: porteur.id, champs };
}

// --- Résultat ---

/**
 * Une sortie peut être le résultat d'une course si c'est une course à pied du même jour, à un jour près : loin de chez
 * soi, une montre et un téléphone n'écrivent pas toujours la même date. Un but personnel accepte toute sortie.
 */
export function peutEtreLeResultat(
  objectif: Pick<Objectif, 'nature' | 'date'>,
  sortie: { date: string; sport: SportSortie },
): boolean {
  if (objectif.nature === 'personnel') return true;
  return sortie.sport === 'course' && Math.abs(joursEntreDates(objectif.date, sortie.date)) <= 1;
}

/** Une sortie couvre une distance sans la dépasser de plus de 2 % : la règle des records (records.ts). */
export function couvreLaDistance(sortieM: number, distanceM: number): boolean {
  return sortieM >= distanceM && sortieM <= distanceM * 1.02;
}

export interface ResultatLu {
  tempsS: number | null;
  /** Temps écrit par la personne, ou lu dans la sortie reliée. */
  source: 'saisie' | 'journal' | null;
  allureSKm: number | null;
  /** Écart au temps visé, en secondes ; négatif, plus rapide. Null quand rien ne se compare. */
  ecartS: number | null;
  /** La sortie reliée ne fait pas la distance de l'objectif : son temps ne se compare pas au temps visé. */
  autreDistance: boolean;
}

/**
 * Résultat d'un objectif terminé. Le temps écrit passe avant celui de la sortie : une montre part et s'arrête rarement sur
 * les lignes. Le temps d'une sortie se compare au temps visé seulement si elle couvre la distance ; rien n'est estimé.
 */
export function resultatDe(
  objectif: Pick<Objectif, 'distanceM' | 'objectifS' | 'resultatS'>,
  sortie: { distanceM: number; dureeS: number } | null,
): ResultatLu {
  const { distanceM, objectifS, resultatS } = objectif;
  const ecart = (tempsS: number) => (objectifS === null ? null : tempsS - objectifS);
  if (resultatS !== null) {
    return {
      tempsS: resultatS,
      source: 'saisie',
      allureSKm: distanceM === null ? null : (resultatS * 1000) / distanceM,
      ecartS: ecart(resultatS),
      autreDistance: false,
    };
  }
  if (sortie === null) return { tempsS: null, source: null, allureSKm: null, ecartS: null, autreDistance: false };
  const comparable = distanceM !== null && couvreLaDistance(sortie.distanceM, distanceM);
  return {
    tempsS: sortie.dureeS,
    source: 'journal',
    allureSKm: sortie.distanceM > 0 ? (sortie.dureeS * 1000) / sortie.distanceM : null,
    ecartS: comparable ? ecart(sortie.dureeS) : null,
    autreDistance: distanceM !== null && !comparable,
  };
}
