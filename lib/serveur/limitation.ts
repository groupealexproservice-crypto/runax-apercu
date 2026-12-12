/**
 * Limitation des tentatives (connexion, inscription, signalement) : fenêtre glissante en mémoire.
 * Elle protège un service d'une seule instance ; une base partagée devra reprendre cette règle.
 */

const horodatages = new Map<string, number[]>();
const LIMITE_CLES = 10000;

/** Retourne true si l'action est permise, et la comptabilise. */
export function autoriser(cle: string, maximum: number, fenetreMs: number, maintenant = Date.now()): boolean {
  if (horodatages.size > LIMITE_CLES) horodatages.clear();
  const debut = maintenant - fenetreMs;
  const recents = (horodatages.get(cle) ?? []).filter((t) => t > debut);
  if (recents.length >= maximum) {
    horodatages.set(cle, recents);
    return false;
  }
  recents.push(maintenant);
  horodatages.set(cle, recents);
  return true;
}
