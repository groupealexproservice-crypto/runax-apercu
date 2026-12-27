/**
 * Sorties du journal personnel : types, validation de la saisie, indicateurs calculés.
 * Fonctions pures. La date du jour est toujours fournie par l'appelant. Les messages de la validation sont dans
 * messages/*.json (section « run.errors ») et se rendent dans la langue demandée, en français par défaut.
 */

import { defaultLocale, type Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { duration } from './activite-fusion';
import { estFuseau, jourDans } from './fuseaux';
import { formaterAllure, vitesseKmh } from './temps';
import {
  ajouterJoursIso,
  echec,
  estDateIso,
  formaterDateLongue,
  nettoyerTexte,
  reussi,
  type ErreurChamp,
  type Resultat,
} from './validation';

/** Types de sortie, nommés dans chaque langue de l'interface. */
export const TYPES_SORTIE = [
  { id: 'facile', libelle: 'Sortie facile', libelleEn: 'Easy run' },
  { id: 'longue', libelle: 'Sortie longue', libelleEn: 'Long run' },
  { id: 'fractionne', libelle: 'Fractionné', libelleEn: 'Intervals' },
  { id: 'tempo', libelle: 'Allure tempo', libelleEn: 'Tempo run' },
  { id: 'cotes', libelle: 'Côtes', libelleEn: 'Hills' },
  { id: 'course', libelle: 'Course', libelleEn: 'Race' },
  { id: 'autre', libelle: 'Autre', libelleEn: 'Other' },
] as const;

export type TypeSortie = (typeof TYPES_SORTIE)[number]['id'];

/**
 * D'où vient la sortie : écrite à la main, lue dans un fichier, enregistrée en direct sur le site, ou reçue d'un
 * connecteur. « strava » est prévu pour un futur connecteur : ces données ne doivent jamais être partagées à d'autres
 * membres ni utilisées par l'intelligence artificielle (voir docs/conformite.md).
 */
export const ORIGINES_SORTIE = ['saisie', 'fichier', 'direct', 'connecteur', 'strava'] as const;
export type OrigineSortie = (typeof ORIGINES_SORTIE)[number];

/**
 * Activité faite. Le journal est un journal de course : « course » par défaut. Une autre activité lue dans un fichier (le
 * vélo, par exemple) reste au journal, mais ne compte ni dans un challenge ni dans les records.
 */
export const SPORTS_SORTIE = ['course', 'marche', 'autre'] as const;
export type SportSortie = (typeof SPORTS_SORTIE)[number];

/** Terrain, quand la personne le dit ou que le fichier le donne. */
export const TERRAINS_SORTIE = ['route', 'sentier', 'piste', 'tapis', 'mixte'] as const;
export type TerrainSortie = (typeof TERRAINS_SORTIE)[number];

const LIBELLES_SPORT: Record<Locale, Record<SportSortie, string>> = {
  fr: { course: 'Course à pied', marche: 'Marche', autre: 'Autre activité' },
  en: { course: 'Running', marche: 'Walking', autre: 'Other activity' },
};

const LIBELLES_TERRAIN: Record<Locale, Record<TerrainSortie, string>> = {
  fr: { route: 'Route', sentier: 'Sentier', piste: 'Piste', tapis: 'Tapis de course', mixte: 'Mixte' },
  en: { route: 'Road', sentier: 'Trail', piste: 'Track', tapis: 'Treadmill', mixte: 'Mixed' },
};

export function libelleSport(sport: SportSortie, langue: Locale): string {
  return LIBELLES_SPORT[langue][sport];
}

export function libelleTerrain(terrain: TerrainSortie, langue: Locale): string {
  return LIBELLES_TERRAIN[langue][terrain];
}

export function estSport(valeur: unknown): valeur is SportSortie {
  return (SPORTS_SORTIE as readonly unknown[]).includes(valeur);
}

export function estTerrain(valeur: unknown): valeur is TerrainSortie {
  return (TERRAINS_SORTIE as readonly unknown[]).includes(valeur);
}

export const DISTANCE_MAX_KM = 300;
export const DUREE_MAX_S = 72 * 3600;
export const DENIVELE_MAX_M = 10000;
export const TITRE_MAX = 80;
export const NOTES_MAX = 1000;
export const RESSENTI_MAX = 500;
export const DATE_PLANCHER = '2000-01-01';

export interface SaisieSortie {
  date: string;
  type: string;
  titre: string;
  distance: string;
  duree: string;
  denivele: string;
  notes: string;
  /** Facultatifs : un formulaire ancien ne les envoie pas. */
  ressenti?: string;
  rpe?: string;
  sport?: string;
  terrain?: string;
}

export interface SortieValidee {
  date: string;
  type: TypeSortie;
  sport: SportSortie;
  terrain: TerrainSortie | null;
  titre: string;
  distanceM: number;
  dureeS: number;
  deniveleM: number | null;
  notes: string;
  ressenti: string;
  rpe: number | null;
}

/** Nom d'un type de sortie dans la langue de la page ; un type inconnu s'appelle « Autre » (« Other »). */
export function libelleType(id: string, langue: Locale = 'fr'): string {
  const type = TYPES_SORTIE.find((t) => t.id === id);
  if (!type) return langue === 'en' ? 'Other' : 'Autre';
  return langue === 'en' ? type.libelleEn : type.libelle;
}

/**
 * Nature d'une sortie : son type pour une course à pied ; sinon l'activité d'abord. Quarante kilomètres à vélo ne sont
 * pas une « sortie facile ».
 */
export function libelleNature({ type, sport }: { type: string; sport: SportSortie }, langue: Locale): string {
  if (sport === 'course') return libelleType(type, langue);
  const activite = libelleSport(sport, langue);
  return type === 'autre' ? activite : `${activite}, ${enPetitesLettres(libelleType(type, langue))}`;
}

/** Première lettre en minuscule, pour un libellé placé au milieu d'une phrase. */
function enPetitesLettres(libelle: string): string {
  return libelle.charAt(0).toLowerCase() + libelle.slice(1);
}

/** Activité et terrain d'une sortie, en une phrase : « Course à pied, sentier. » */
export function phraseActivite(
  { sport, terrain }: { sport: SportSortie; terrain: TerrainSortie | null },
  langue: Locale,
): string {
  const activite = libelleSport(sport, langue);
  return terrain === null ? `${activite}.` : `${activite}, ${enPetitesLettres(libelleTerrain(terrain, langue))}.`;
}

function estType(id: string): id is TypeSortie {
  return TYPES_SORTIE.some((t) => t.id === id);
}

/** Lit un nombre écrit à la française ou à l'anglaise, jusqu'à trois décimales : « 10,2 » ou « 10.2 ». */
export function lireNombre(brut: string): number | null {
  const texte = brut.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,3})?$/.test(texte)) return null;
  return Number(texte);
}

/**
 * Valide la saisie d'une sortie. Messages dans la langue de la page ; le titre automatique (type et date, si le titre
 * est laissé vide) aussi : il est enregistré tel quel, comme un titre écrit par le membre.
 */
export function validerSortie(
  saisie: SaisieSortie,
  aujourdhui: string,
  langue: Locale = defaultLocale,
): Resultat<SortieValidee> {
  const t = getT(langue);
  const erreurs: ErreurChamp[] = [];

  const date = saisie.date.trim();
  if (!estDateIso(date) || date < DATE_PLANCHER) {
    erreurs.push({ champ: 'date', message: t('run.errors.date') });
  } else if (date > ajouterJoursIso(aujourdhui, 1)) {
    erreurs.push({ champ: 'date', message: t('run.errors.future') });
  }

  const type = saisie.type.trim();
  if (!estType(type)) erreurs.push({ champ: 'type', message: t('run.errors.type') });

  const titre = nettoyerTexte(saisie.titre);
  if ([...titre].length > TITRE_MAX) {
    erreurs.push({ champ: 'titre', message: t('run.errors.titleTooLong', { max: TITRE_MAX }) });
  }

  const km = lireNombre(saisie.distance);
  if (km === null || km <= 0 || km > DISTANCE_MAX_KM) {
    erreurs.push({ champ: 'distance', message: t('run.errors.distance', { max: DISTANCE_MAX_KM }) });
  }

  const duree = saisie.duree.trim();
  let dureeS: number | null = null;
  try {
    dureeS = duration(duree);
  } catch {
    dureeS = null;
  }
  if (dureeS === null || dureeS <= 0 || dureeS > DUREE_MAX_S) {
    erreurs.push({ champ: 'duree', message: t('run.errors.duration') });
  }

  const denivelBrut = saisie.denivele.trim();
  let deniveleM: number | null = null;
  if (denivelBrut !== '') {
    if (!/^\d+$/.test(denivelBrut) || Number(denivelBrut) > DENIVELE_MAX_M) {
      erreurs.push({ champ: 'denivele', message: t('run.errors.elevation', { max: DENIVELE_MAX_M }) });
    } else {
      deniveleM = Number(denivelBrut);
    }
  }

  const notes = nettoyerTexte(saisie.notes, true);
  if ([...notes].length > NOTES_MAX) {
    erreurs.push({ champ: 'notes', message: t('run.errors.notesTooLong', { max: NOTES_MAX }) });
  }

  const ressenti = nettoyerTexte(saisie.ressenti ?? '', true);
  if ([...ressenti].length > RESSENTI_MAX) {
    erreurs.push({ champ: 'ressenti', message: t('run.errors.feelingTooLong', { max: RESSENTI_MAX }) });
  }
  const rpeBrut = (saisie.rpe ?? '').trim();
  let rpe: number | null = null;
  if (rpeBrut !== '') {
    if (!/^(10|[1-9])$/.test(rpeBrut)) {
      erreurs.push({ champ: 'rpe', message: t('run.errors.effort') });
    } else {
      rpe = Number(rpeBrut);
    }
  }

  // Sans indication, une sortie du journal est une course à pied, sur un terrain inconnu.
  const sport = (saisie.sport ?? '').trim() || 'course';
  if (!estSport(sport)) erreurs.push({ champ: 'sport', message: t('run.errors.sport') });
  const terrain = (saisie.terrain ?? '').trim() || null;
  if (terrain !== null && !estTerrain(terrain)) erreurs.push({ champ: 'terrain', message: t('run.errors.terrain') });

  if (erreurs.length > 0 || km === null || dureeS === null || !estType(type) || !estSport(sport)) return echec(erreurs);

  const titreFinal = titre !== '' ? titre : `${libelleType(type, langue)}, ${formaterDateLongue(date, langue)}`;
  return reussi({
    date,
    type,
    sport,
    terrain: estTerrain(terrain) ? terrain : null,
    titre: titreFinal,
    distanceM: Math.round(km * 1000),
    dureeS,
    deniveleM,
    notes,
    ressenti,
    rpe,
  });
}

/** Heure de départ donnée par la source (montre, fichier, suivi en direct), et fuseau de l'appareil. */
export interface DepartSortie {
  debutLe: string | null;
  fuseau: string | null;
}

/**
 * Garde l'heure de départ seulement si elle tombe le jour écrit dans le formulaire, à l'heure du fuseau donné (à un jour
 * près sans fuseau). Une date corrigée à la main l'emporte : l'heure du fichier ne la contredit pas en silence.
 */
export function departGardable(debut: string, fuseau: string, date: string): DepartSortie {
  const aucun: DepartSortie = { debutLe: null, fuseau: null };
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(debut)) return aucun;
  const instant = Date.parse(debut);
  if (!Number.isFinite(instant)) return aucun;
  const debutLe = new Date(instant).toISOString();
  if (estFuseau(fuseau)) return jourDans(debutLe, fuseau) === date ? { debutLe, fuseau } : aucun;
  const jour = debutLe.slice(0, 10);
  const proche = jour >= ajouterJoursIso(date, -1) && jour <= ajouterJoursIso(date, 1);
  return proche ? { debutLe, fuseau: null } : aucun;
}

export interface Indicateurs {
  allureSKm: number | null;
  allure: string;
  vitesseKmh: number | null;
}

/** Allure moyenne et vitesse. Une distance ou une durée nulles donnent « — ». */
export function indicateurs(distanceM: number, dureeS: number): Indicateurs {
  if (distanceM <= 0 || dureeS <= 0) return { allureSKm: null, allure: '—', vitesseKmh: null };
  // Multiplier avant de diviser évite de perdre une demi-seconde exacte en convertissant les mètres en km.
  const numerateur = dureeS * 1000;
  const allureSKm = Number.isFinite(numerateur) ? numerateur / distanceM : dureeS / (distanceM / 1000);
  return { allureSKm, allure: formaterAllure(allureSKm), vitesseKmh: vitesseKmh(allureSKm) };
}

/** Une sortie d'origine Strava ne peut ni être partagée ni servir à l'intelligence artificielle. */
export function peutPartager(origine: OrigineSortie): boolean {
  return origine !== 'strava';
}

export function usageIaAutorise(origine: OrigineSortie): boolean {
  return origine !== 'strava';
}
