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

const attendreMs = (ms: number) => new Promise<void>((resoudre) => setTimeout(resoudre, ms));

/**
 * Exécute `travail` et ne rend la main qu'après `dureeMs` au moins, même en cas d'erreur : la durée de la réponse ne
 * dit pas si le travail a trouvé un compte (demande de lien de réinitialisation).
 */
export async function avecDureeMinimale<T>(
  dureeMs: number,
  travail: () => Promise<T>,
  attendre: (ms: number) => Promise<void> = attendreMs,
): Promise<T> {
  const debut = performance.now();
  try {
    return await travail();
  } finally {
    const reste = dureeMs - (performance.now() - debut);
    if (reste > 0) await attendre(reste);
  }
}
