/**
 * BENEX Data Hub — lecture canonique du journal autorisé, version 3.
 * Unités : mètre et seconde. Jour civil : America/Montreal.
 * Strava est exclu même si l’appelant l’a laissé passer.
 */

import { expliquerFacteurs, type FacteurExplique } from './facteurs';
import { compterStrava, estOrigineStrava } from './filtres';

export interface SortieHub {
  origine: string;
  doublonDe: string | null;
  distanceM?: number;
  dureeS?: number;
}

export interface LectureHub {
  version: 3;
  uniteDistance: 'm';
  uniteDuree: 's';
  fuseau: 'America/Montreal';
  seances: number;
  seancesRetenues: number;
  doublons: number;
  metres: number | null;
  dureeS: number | null;
  sources: { saisie: number; fichier: number; autre: number };
  stravaExclues: number;
  facteurs: string[];
  explications: FacteurExplique[];
}

export function lireHub(sorties: readonly SortieHub[]): LectureHub {
  const stravaExclues = compterStrava(sorties);
  const autorisees = sorties.filter((s) => !estOrigineStrava(s.origine));
  const sources = { saisie: 0, fichier: 0, autre: 0 };
  let doublons = 0;
  let seancesRetenues = 0;
  let metres = 0;
  let dureeS = 0;
  let metresIncomplets = false;
  let dureeIncomplete = false;
  for (const sortie of autorisees) {
    if (sortie.doublonDe !== null) doublons += 1;
    else {
      seancesRetenues += 1;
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
  const facteurs = [
    'hub-unites',
    ...(stravaExclues > 0 ? ['strava-exclu'] : []),
    ...(doublons > 0 ? ['doublon-ignore'] : []),
  ];
  return {
    version: 3,
    uniteDistance: 'm',
    uniteDuree: 's',
    fuseau: 'America/Montreal',
    seances: autorisees.length,
    seancesRetenues,
    doublons,
    metres: metresIncomplets ? null : metres,
    dureeS: dureeIncomplete ? null : dureeS,
    sources,
    stravaExclues,
    facteurs,
    explications: expliquerFacteurs(facteurs),
  };
}
