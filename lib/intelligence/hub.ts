/**
 * RUNAX Data Hub — lecture canonique du journal autorisé, version 5.
 * Unités : mètre et seconde. Jour civil : America/Montreal.
 * Strava est exclu même si l’appelant l’a laissé passer.
 *
 * Version 4 : une sortie datée d’après le jour lu ne compte qu’à partir de sa date, comme dans les autres moteurs.
 * Version 5 : mêmes nombres ; un total inconnu dit ce qui manque, la distance ou la durée d’une sortie.
 */

import { expliquerFacteurs, type FacteurExplique } from './facteurs';
import { compterStrava, estOrigineStrava } from './filtres';

export interface SortieHub {
  date?: string;
  origine: string;
  doublonDe: string | null;
  distanceM?: number;
  dureeS?: number;
}

export interface LectureHub {
  version: 5;
  uniteDistance: 'm';
  uniteDuree: 's';
  fuseau: 'America/Montreal';
  seances: number;
  seancesRetenues: number;
  doublons: number;
  metres: number | null;
  dureeS: number | null;
  /** Dates de la plus ancienne et de la plus récente sortie retenues : la fraîcheur du journal. */
  premiere: string | null;
  derniere: string | null;
  sources: { saisie: number; fichier: number; autre: number };
  stravaExclues: number;
  facteurs: string[];
  explications: FacteurExplique[];
}

export function lireHub(sorties: readonly SortieHub[], aujourdhui?: string): LectureHub {
  const connues = sorties.filter((s) => aujourdhui === undefined || s.date === undefined || s.date <= aujourdhui);
  const stravaExclues = compterStrava(connues);
  const autorisees = connues.filter((s) => !estOrigineStrava(s.origine));
  const sources = { saisie: 0, fichier: 0, autre: 0 };
  let doublons = 0;
  let seancesRetenues = 0;
  let metres = 0;
  let dureeS = 0;
  let metresIncomplets = false;
  let dureeIncomplete = false;
  const dates: string[] = [];
  for (const sortie of autorisees) {
    if (sortie.doublonDe !== null) doublons += 1;
    else {
      seancesRetenues += 1;
      if (sortie.date !== undefined) dates.push(sortie.date);
      if (sortie.distanceM !== undefined && Number.isFinite(sortie.distanceM) && sortie.distanceM > 0) {
        metres += sortie.distanceM;
      } else {
        metresIncomplets = true;
      }
      if (sortie.dureeS !== undefined && Number.isFinite(sortie.dureeS) && sortie.dureeS > 0) {
        dureeS += sortie.dureeS;
      } else {
        dureeIncomplete = true;
      }
    }
    if (sortie.origine === 'saisie') sources.saisie += 1;
    else if (sortie.origine === 'fichier') sources.fichier += 1;
    else sources.autre += 1;
  }
  dates.sort();
  const facteurs = [
    'hub-unites',
    ...(stravaExclues > 0 ? ['strava-exclu'] : []),
    ...(doublons > 0 ? ['doublon-ignore'] : []),
    ...(metresIncomplets ? ['distance-inconnue'] : []),
    ...(dureeIncomplete ? ['duree-inconnue'] : []),
  ];
  return {
    version: 5,
    uniteDistance: 'm',
    uniteDuree: 's',
    fuseau: 'America/Montreal',
    seances: autorisees.length,
    seancesRetenues,
    doublons,
    metres: metresIncomplets ? null : metres,
    dureeS: dureeIncomplete ? null : dureeS,
    premiere: dates[0] ?? null,
    derniere: dates.at(-1) ?? null,
    sources,
    stravaExclues,
    facteurs,
    explications: expliquerFacteurs(facteurs),
  };
}
