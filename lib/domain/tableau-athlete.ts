/**
 * Tableau de bord athlète (section 06.2). Chiffres lus dans le journal, le profil, les plans et la course du Lab.
 * Une valeur absente reste absente. Aucun avis médical, aucune séance inventée.
 */

import { courses, metresCourus, uneFois, type SortieCourable } from './comptage';
import { semainesDe, type SeanceSuivie } from './fenetres';
import { recordsDuJournal, type RecordsJournal, type SortieRecord } from './records';

export interface SortieTableau extends SeanceSuivie, SortieRecord, SortieCourable {
  id: string;
}

export interface PlanTableau {
  id: string;
  titre: string;
  seances: readonly { status: 'planned' | 'done'; localDay: string }[];
}

export interface ProfilTableau {
  discipline: string;
  objectif: string;
  niveau: string;
  volumeHebdoMin: number;
  disponibilites: string;
  historique: string;
}

export interface CourseTableau {
  date: string;
  distanceM: number;
  objectifS: number | null;
}

export interface TableauAthlete {
  profil: ProfilTableau | null;
  prochaine: { planId: string; titrePlan: string; jour: string } | null;
  course: CourseTableau | null;
  mois: { debut: string; metres: number; dureeS: number; courses: number };
  semaine: { metres: number; precedentMetres: number | null; dureeS: number };
  progression: {
    code: 'insuffisante' | 'hausse' | 'baisse' | 'stable';
    metres: number;
    precedentMetres: number | null;
  };
  records: RecordsJournal;
}

function dansMois(date: string, debut: string, aujourdhui: string): boolean {
  return date >= debut && date <= aujourdhui;
}

/** Premier jour du mois civil de `aujourdhui` (AAAA-MM-JJ). */
export function debutDuMois(aujourdhui: string): string {
  return `${aujourdhui.slice(0, 7)}-01`;
}

/**
 * Prochaine séance encore prévue après aujourd’hui. Celle du jour reste sur la carte « Séance du jour ».
 * Plusieurs plans : le jour le plus tôt, puis l’identifiant du plan.
 */
export function prochaineSeance(plans: readonly PlanTableau[], aujourdhui: string): TableauAthlete['prochaine'] {
  let choisie: TableauAthlete['prochaine'] = null;
  for (const plan of plans) {
    for (const seance of plan.seances) {
      if (seance.status !== 'planned' || seance.localDay <= aujourdhui) continue;
      if (
        !choisie ||
        seance.localDay < choisie.jour ||
        (seance.localDay === choisie.jour && plan.id < choisie.planId)
      ) {
        choisie = { planId: plan.id, titrePlan: plan.titre, jour: seance.localDay };
      }
    }
  }
  return choisie;
}

export function tableauAthlete(entree: {
  sorties: readonly SortieTableau[];
  plans: readonly PlanTableau[];
  profil: ProfilTableau | null;
  course: CourseTableau | null;
  aujourdhui: string;
}): TableauAthlete {
  const { sorties, aujourdhui } = entree;
  const debut = debutDuMois(aujourdhui);
  const duMois = sorties.filter((sortie) => dansMois(sortie.date, debut, aujourdhui));
  const semaines = semainesDe([...sorties], aujourdhui, 2);
  const recente = semaines.at(-1);
  const precedente = semaines.at(-2);
  const metres = recente?.distanceM ?? 0;
  const precedentMetres = precedente && precedente.distanceM > 0 ? precedente.distanceM : null;
  let code: TableauAthlete['progression']['code'] = 'insuffisante';
  if (precedentMetres !== null) {
    if (metres > precedentMetres * 1.1) code = 'hausse';
    else if (metres < precedentMetres * 0.9) code = 'baisse';
    else code = 'stable';
  }
  const profil =
    entree.profil &&
    (entree.profil.discipline ||
      entree.profil.objectif ||
      entree.profil.niveau ||
      entree.profil.disponibilites ||
      entree.profil.historique ||
      entree.profil.volumeHebdoMin > 0)
      ? entree.profil
      : null;
  return {
    profil,
    prochaine: prochaineSeance(entree.plans, aujourdhui),
    course: entree.course,
    mois: {
      debut,
      metres: metresCourus(duMois),
      dureeS: uneFois(duMois).reduce((total, sortie) => total + sortie.dureeS, 0),
      courses: courses(duMois).length,
    },
    semaine: {
      metres,
      precedentMetres,
      dureeS: recente?.dureeCourseS ?? 0,
    },
    progression: { code, metres, precedentMetres },
    records: recordsDuJournal(sorties),
  };
}
