/**
 * Aide au plan branchée au journal et au profil. Le générateur reste un exemple :
 * ces chiffres ne remplacent pas un entraîneur, et aucune allure n’est inventée.
 */

import { semainesDe, type SeanceSuivie } from './fenetres';
import { LIMITES_PLAN, OBJECTIFS, type Discipline, type Niveau, type ParametresPlan } from './plan';

export interface ProfilAidePlan {
  discipline: string;
  niveau: string;
  volumeHebdoMin: number;
}

export interface JournalAidePlan {
  minutes: number;
  metres: number;
  courses: number;
}

const DISCIPLINES_PLAN: readonly Discipline[] = ['piste', 'route', 'trail'];

/** Niveau du profil de coureur vers le niveau du générateur. Un niveau inconnu reste sans correspondance. */
export function niveauPlanDepuisProfil(niveau: string): Niveau | null {
  if (niveau === 'debut') return 'debutant';
  if (niveau === 'regulier') return 'intermediaire';
  if (niveau === 'confirme' || niveau === 'competition') return 'avance';
  return null;
}

export function disciplinePlanDepuisProfil(discipline: string): Discipline | null {
  return DISCIPLINES_PLAN.find((id) => id === discipline) ?? null;
}

/** Minutes de course des 7 derniers jours, lues dans le journal dédoublonné. */
export function journalPourPlan(sorties: readonly SeanceSuivie[], aujourdhui: string): JournalAidePlan {
  const semaine = semainesDe([...sorties], aujourdhui, 1)[0];
  return {
    minutes: Math.round((semaine?.dureeCourseS ?? 0) / 60),
    metres: semaine?.distanceM ?? 0,
    courses: semaine?.courses ?? 0,
  };
}

function dureeDansLesBornes(minutes: number): number | null {
  if (!Number.isFinite(minutes) || minutes <= 0) return null;
  return Math.min(LIMITES_PLAN.dureeDepartMax, Math.max(LIMITES_PLAN.dureeDepartMin, Math.round(minutes)));
}

/**
 * Paramètres de départ. Le journal prime sur le volume déclaré. Sans donnée utilisable, les défauts restent.
 * Le cross n’a pas de discipline dans le générateur : le défaut route est conservé.
 */
export function parametresDepuisJournal(
  defaut: ParametresPlan,
  journal: JournalAidePlan,
  profil: ProfilAidePlan | null,
): ParametresPlan {
  const discipline = (profil && disciplinePlanDepuisProfil(profil.discipline)) || defaut.discipline;
  const niveau = (profil && niveauPlanDepuisProfil(profil.niveau)) || defaut.niveau;
  const objectif =
    OBJECTIFS.find((item) => item.discipline === discipline && item.id === defaut.objectif)?.id ??
    OBJECTIFS.find((item) => item.discipline === discipline)?.id ??
    defaut.objectif;
  const depuisJournal = dureeDansLesBornes(journal.minutes);
  const depuisProfil = profil ? dureeDansLesBornes(profil.volumeHebdoMin) : null;
  return {
    ...defaut,
    discipline,
    niveau,
    objectif,
    dureeDepartMin: depuisJournal ?? depuisProfil ?? defaut.dureeDepartMin,
  };
}
