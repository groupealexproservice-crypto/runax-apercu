/**
 * Répétitions d'une course : une sortie du journal où la personne a essayé, avant le jour de la course, une allure, un
 * ravitaillement, du matériel ou le parcours. Le site met ce que la sortie a mesuré à côté de ce que la personne en a noté ; il
 * n'en tire ni conseil, ni note. Fonctions pures.
 */
import { passagesConcordants, type PassagesStockes } from '@/lib/domain/passages';
import { usageIaAutorise, type OrigineSortie, type SportSortie } from '@/lib/domain/sorties';
import { VARIATION_HABITUELLE } from './comparateur';
import { champEssai, ESSAIS, REPETITION_TEXTE_MAX, type NotesRepetition } from './repetitions-bornes';

/** Saisie du formulaire : une case cochée y porte une valeur, une case vide n'en a aucune. */
export function lireNotes(
  champs: Readonly<Record<string, string | undefined>>,
): { notes: NotesRepetition } | { trop: ('ravitaillement' | 'bilan')[] } | { vide: true } {
  const [ravitaillement = '', bilan = ''] = [champs.ravitaillement?.trim(), champs.bilan?.trim()];
  const trop = (['ravitaillement', 'bilan'] as const).filter(
    (nom) => [...(champs[nom]?.trim() ?? '')].length > REPETITION_TEXTE_MAX,
  );
  if (trop.length > 0) return { trop };
  const essais = ESSAIS.filter((essai) => champs[champEssai(essai)]);
  if (essais.length === 0 && ravitaillement === '' && bilan === '') return { vide: true };
  return { notes: { essais, ravitaillement, bilan } };
}

/** Une course à pied d'avant le jour de la course. Les sorties de Strava ne servent pas au laboratoire. */
export const peutRepeter = (
  course: { date: string },
  sortie: { date: string; sport: SportSortie; origine: OrigineSortie },
): boolean => sortie.sport === 'course' && sortie.date < course.date && usageIaAutorise(sortie.origine);

export type AllureEssayee =
  | { tenus: number; mesures: number; viseeSKm: number }
  /** Rien à compter : aucun temps visé pour cette course, ou aucun temps par kilomètre dans la sortie. */
  | 'sansTemps'
  | 'sansPassages';

/**
 * Kilomètres courus à l'allure visée : à 2 % près, l'écart sous lequel le comparateur n'annonce rien. Le relief n'est pas
 * corrigé, et la page le dit.
 */
export function allureEssayee(
  course: { distanceM: number | null; objectifS: number | null },
  sortie: { distanceM: number; dureeS: number; passages?: PassagesStockes | null },
): AllureEssayee {
  if (!course.distanceM || !course.objectifS) return 'sansTemps';
  const passages = passagesConcordants(sortie.passages ?? null, sortie.distanceM, sortie.dureeS);
  if (!passages || passages.secondes.length === 0) return 'sansPassages';
  const viseeSKm = course.objectifS / (course.distanceM / 1000);
  const ecart = (viseeSKm * VARIATION_HABITUELLE.allurePct) / 100;
  const tenus = passages.secondes.filter((secondes) => Math.abs(secondes - viseeSKm) <= ecart).length;
  return { tenus, mesures: passages.secondes.length, viseeSKm };
}
