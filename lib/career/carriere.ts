/**
 * Passeport de carrière, calculé à chaque lecture depuis le journal et les objectifs : une sortie corrigée ou supprimée le
 * change aussitôt, et rien n'en est gardé. Il ne dit que ce qui est écrit, et chaque ligne garde sa source. Ce qui manque
 * reste absent : une saison sans course à pied n'a pas « 0 km ».
 */
import { courses, metresCourus } from '@/lib/domain/comptage';
import { resultatDe, type Objectif, type ResultatLu } from '@/lib/domain/objectifs';
import type { SortieRecap } from '@/lib/domain/recap';
import { recordsParDistance, type DistanceRecord } from '@/lib/domain/records';
import type { OrigineSortie, TerrainSortie } from '@/lib/domain/sorties';

/** Ce que le passeport lit d'une sortie : ni note, ni ressenti, ni fréquence cardiaque, ni tracé. */
export interface SortieDeCarriere extends SortieRecap {
  origine: OrigineSortie;
  terrain: TerrainSortie | null;
}

export interface Marque<T> {
  distance: DistanceRecord;
  sortie: T;
}

/** Une année civile. */
export interface Saison<T> {
  annee: string;
  enCours: boolean;
  /** Courses à pied, chacune une fois ; null quand le journal n'en a aucune cette année-là. */
  courues: { sorties: number; metres: number; dureeS: number; jours: number; plusLongue: T } | null;
  coursesTerminees: number;
  objectifsAtteints: number;
}

export interface Progression<T> {
  distance: DistanceRecord;
  /** De la plus récente à la plus ancienne ; l'écart compare à la saison d'avant qui a un temps, négatif si plus rapide. */
  saisons: { annee: string; sortie: T; ecartS: number | null }[];
}

export interface ObjectifConclu<T> {
  objectif: Objectif;
  /** Sortie du journal reliée à cet objectif. */
  sortie: T | null;
  resultat: ResultatLu;
  /** Temps visé tenu, ou but marqué atteint ; null quand rien ne se compare. */
  atteint: boolean | null;
}

export interface Passeport<T> {
  /** Jour de la première course à pied du journal. */
  depuis: string | null;
  marques: Marque<T>[];
  /** Distances sans aucune sortie à leur mesure. */
  sansMarque: DistanceRecord[];
  saisons: Saison<T>[];
  progression: Progression<T>[];
  courses: ObjectifConclu<T>[];
  atteints: ObjectifConclu<T>[];
}

const anneeDe = ({ date }: { date: string }) => date.slice(0, 4);

/** Meilleur temps de chaque distance, par la règle des records ; la sortie rendue est celle du journal. */
function marquesDe<T extends SortieDeCarriere>(journal: readonly T[]): Map<DistanceRecord, T | null> {
  return new Map(
    recordsParDistance(journal).map(({ id, sortie }) => [id, journal.find((autre) => autre === sortie) ?? null]),
  );
}

function conclure<T extends SortieDeCarriere>(objectif: Objectif, journal: readonly T[]): ObjectifConclu<T> {
  const sortie = journal.find(({ id }) => id === objectif.sortieId) ?? null;
  const resultat = resultatDe(objectif, sortie);
  // Sans écart à lire, un but personnel est atteint parce que la personne l'a dit ; une course reste sans réponse.
  const atteint = resultat.ecartS === null ? (objectif.nature === 'personnel' ? true : null) : resultat.ecartS <= 0;
  return { objectif, sortie, resultat, atteint };
}

/** Le journal va de la sortie la plus récente à la plus ancienne, avec ses doublons repérés (versJournal). */
export function passeportDe<T extends SortieDeCarriere>(
  journal: readonly T[],
  objectifs: readonly Objectif[],
  aujourdhui: string,
): Passeport<T> {
  const courues = courses(journal);
  const conclus = objectifs
    .filter(({ etat }) => etat === 'couru')
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((objectif) => conclure(objectif, journal));
  const terminees = conclus.filter(({ objectif }) => objectif.nature === 'course');
  const atteints = conclus.filter(({ atteint }) => atteint === true);
  const annees = [...new Set([...courues, ...conclus.map(({ objectif }) => objectif)].map(anneeDe))].sort().reverse();
  const parAnnee = new Map(annees.map((annee) => [annee, courues.filter((sortie) => anneeDe(sortie) === annee)]));
  const meilleures = marquesDe(courues);
  const parSaison = annees.map((annee) => ({ annee, marques: marquesDe(parAnnee.get(annee) ?? []) }));

  return {
    depuis: courues.map(({ date }) => date).sort()[0] ?? null,
    marques: [...meilleures].flatMap(([distance, sortie]) => (sortie ? [{ distance, sortie }] : [])),
    sansMarque: [...meilleures].flatMap(([distance, sortie]) => (sortie ? [] : [distance])),
    saisons: annees.map((annee) => {
      const sorties = parAnnee.get(annee) ?? [];
      const [premiere] = sorties;
      return {
        annee,
        enCours: annee === aujourdhui.slice(0, 4),
        courues: premiere
          ? {
              sorties: sorties.length,
              metres: metresCourus(sorties),
              dureeS: sorties.reduce((somme, { dureeS }) => somme + dureeS, 0),
              jours: new Set(sorties.map(({ date }) => date)).size,
              plusLongue: sorties.reduce((longue, s) => (s.distanceM > longue.distanceM ? s : longue), premiere),
            }
          : null,
        coursesTerminees: terminees.filter(({ objectif }) => anneeDe(objectif) === annee).length,
        objectifsAtteints: atteints.filter(({ objectif }) => anneeDe(objectif) === annee).length,
      };
    }),
    progression: [...meilleures.keys()].flatMap((distance) => {
      const temps = parSaison.flatMap(({ annee, marques }) => {
        const sortie = marques.get(distance);
        return sortie ? [{ annee, sortie }] : [];
      });
      // Une seule saison ne montre aucune progression.
      if (temps.length < 2) return [];
      return [
        {
          distance,
          saisons: temps.map((saison, i) => {
            const avant = temps[i + 1];
            return { ...saison, ecartS: avant ? saison.sortie.dureeS - avant.sortie.dureeS : null };
          }),
        },
      ];
    }),
    courses: terminees,
    atteints,
  };
}
