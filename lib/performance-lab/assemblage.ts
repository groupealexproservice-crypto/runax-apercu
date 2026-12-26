/**
 * Assemble le contrat v1 à partir du journal dédoublonné et des lignes du Lab.
 * Aucune donnée de santé, aucune coordonnée, aucun brouillon.
 */

import { courses, metresCourus } from '@/lib/domain/comptage';
import type { OrigineSortie, SportSortie, TerrainSortie } from '@/lib/domain/sorties';
import { avisVisibleAthlete, type AvisLab } from './coaching';
import type { LabV1, SourceLab } from './contrat';
import { dansFenetre, fenetreSemaine } from './semaine';
import { prevuDuJour, type PrevuLab, type SeanceComparable } from './analyse';

export interface SortieLab extends SeanceComparable {
  origine: OrigineSortie;
  terrain: TerrainSortie | null;
  sport: SportSortie;
}

export interface CourseStockeeLab {
  date: string;
  distanceM: number;
  objectifS: number | null;
}

export function sourceDe(origine: OrigineSortie): SourceLab {
  return origine === 'saisie' ? 'declaree' : 'mesuree';
}

function triSeances<T extends { date: string; id: string }>(seances: T[]): T[] {
  return [...seances].sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}

export function assemblerLab(entree: {
  aujourdhui: string;
  sorties: readonly SortieLab[];
  prevus: readonly PrevuLab[];
  course: CourseStockeeLab | null;
  avis: AvisLab | null;
}): LabV1 {
  const fenetre = fenetreSemaine(entree.aujourdhui);
  if (!fenetre) {
    return {
      version: 1,
      etat: 'insuffisant',
      semaine: { debut: entree.aujourdhui, fin: entree.aujourdhui, metres: 0, precedentMetres: null },
      seances: [],
      course: entree.course,
      avisCoach: avisVisibleAthlete(entree.avis),
    };
  }

  const courues = courses(entree.sorties);
  const actuelles = courues.filter((s) => dansFenetre(s.date, fenetre.debut, fenetre.fin));
  const precedentes = courues.filter((s) => dansFenetre(s.date, fenetre.precedentDebut, fenetre.precedentFin));
  const metres = metresCourus(actuelles);
  const precedentMetres = precedentes.length === 0 && actuelles.length === 0 ? null : metresCourus(precedentes);

  const seances = triSeances(
    actuelles.map((s) => ({
      id: s.id,
      date: s.date,
      metres: s.distanceM,
      dureeS: s.dureeS,
      prevuS: prevuDuJour(s.date, entree.sorties, entree.prevus),
      source: sourceDe(s.origine),
    })),
  );

  let etat: LabV1['etat'] = 'pret';
  if (actuelles.length === 0) etat = 'vide';
  else if (precedentMetres === null) etat = 'insuffisant';

  return {
    version: 1,
    etat,
    semaine: { debut: fenetre.debut, fin: fenetre.fin, metres, precedentMetres },
    seances,
    course: entree.course,
    avisCoach: avisVisibleAthlete(entree.avis),
  };
}
