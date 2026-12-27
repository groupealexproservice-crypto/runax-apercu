/**
 * Sorties du journal personnel : types, validation de la saisie, indicateurs calculés.
 * Fonctions pures. La date du jour est toujours fournie par l'appelant. Les messages de la validation sont dans
 * messages/*.json (section « run.errors ») et se rendent dans la langue demandée, en français par défaut.
 */

import { defaultLocale, type Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { duration } from './activite-fusion';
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
 * D'où vient la sortie. « strava » est prévu pour un futur connecteur : ces données ne doivent jamais
 * être partagées à d'autres membres ni utilisées par l'intelligence artificielle (voir docs/conformite.md).
 */
export type OrigineSortie = 'saisie' | 'fichier' | 'strava';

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
}

export interface SortieValidee {
  date: string;
  type: TypeSortie;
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

  if (erreurs.length > 0 || km === null || dureeS === null || !estType(type)) return echec(erreurs);

  const titreFinal = titre !== '' ? titre : `${libelleType(type, langue)}, ${formaterDateLongue(date, langue)}`;
  return reussi({
    date,
    type,
    titre: titreFinal,
    distanceM: Math.round(km * 1000),
    dureeS,
    deniveleM,
    notes,
    ressenti,
    rpe,
  });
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
