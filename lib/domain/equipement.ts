/** Équipement de course : nom et distance d'une paire de chaussures. Un compte de kilomètres, jamais un avis d'usure. */
import type { SportSortie } from './sorties';

export const NOM_CHAUSSURE_MAX = 60;
/** Paires par personne, rangées comprises : borne contre un envoi en boucle. */
export const CHAUSSURES_MAX = 50;
/** Kilomètres déjà courus qu'une paire peut avoir à son ajout. */
export const KM_DEJA_COURUS_MAX = 20_000;

export function lireNomChaussure(saisie: string): string | null {
  const nom = saisie.trim().replace(/\s+/g, ' ');
  return nom !== '' && [...nom].length <= NOM_CHAUSSURE_MAX ? nom : null;
}

/** Kilomètres déjà courus (« 120 », « 12,5 »), en mètres ; vide vaut zéro, une saisie illisible vaut null. */
export function lireKmDejaCourus(saisie: string): number | null {
  const texte = saisie.trim().replace(',', '.');
  if (texte === '') return 0;
  if (!/^\d+(\.\d+)?$/.test(texte)) return null;
  const km = Number(texte);
  return km <= KM_DEJA_COURUS_MAX ? Math.round(km * 1000) : null;
}

/** Une sortie qui use des chaussures : à pied. */
export function sePorte(sortie: { sport: SportSortie }): boolean {
  return sortie.sport === 'course' || sortie.sport === 'marche';
}

export interface SortieChaussee {
  id: string;
  sport: SportSortie;
  distanceM: number;
  doublonDe: string | null;
}

/**
 * Mètres et nombre de sorties par paire. Une même sortie venue de deux sources compte une fois, même si une seule des
 * deux copies porte la paire ; si chacune porte la sienne, celle de la sortie comptée par le journal l'emporte.
 */
export function usageParPaire(
  journal: readonly SortieChaussee[],
  liens: readonly { sortieId: string; chaussureId: string }[],
): Map<string, { metres: number; sorties: number }> {
  const paireDe = new Map(liens.map((lien) => [lien.sortieId, lien.chaussureId]));
  const usage = new Map<string, { metres: number; sorties: number }>();
  for (const sortie of journal) {
    if (sortie.doublonDe !== null || !sePorte(sortie)) continue;
    const copie = journal.find((autre) => autre.doublonDe === sortie.id && paireDe.has(autre.id));
    const paire = paireDe.get(sortie.id) ?? (copie && paireDe.get(copie.id));
    if (!paire) continue;
    const total = usage.get(paire) ?? { metres: 0, sorties: 0 };
    usage.set(paire, { metres: total.metres + sortie.distanceM, sorties: total.sorties + 1 });
  }
  return usage;
}
