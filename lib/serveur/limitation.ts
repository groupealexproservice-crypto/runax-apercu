/**
 * Limitation des tentatives (connexion, inscription, liens envoyés par courriel, signalements, commentaires…) : un
 * nombre maximal de tentatives par clé dans une fenêtre glissante.
 *
 * - Avec PostgreSQL, le compte est partagé par toutes les instances de l'application (table limitation_tentatives,
 *   migration 0008) : plusieurs instances derrière un même répartiteur appliquent la même limite. Avec le fichier JSON,
 *   il reste en mémoire, dans le seul processus que ce stockage sert (lib/serveur/depots/json.ts).
 * - La clé (« connexion-ip:… », « connexion-courriel:… ») n'est jamais gardée en clair : seule son empreinte SHA-256
 *   l'est, avec l'heure de la tentative. Une empreinte d'adresse IP se retrouve par essais : ce qui protège, c'est la
 *   durée courte (une heure au plus, purge planifiée) et l'absence de ces lignes dans les sauvegardes.
 * - Une tentative refusée n'est pas comptée : une rafale bloquée ne prolonge pas le blocage.
 */
import { createHash } from 'node:crypto';
import { maintenantDe, stockageDe, type OptionsStockage } from './depots';

/** Fenêtre la plus longue permise : la purge planifiée efface les tentatives plus anciennes (taches.ts). */
export const FENETRE_MAX_MS = 60 * 60 * 1000;

/** Empreinte sous laquelle une clé est comptée : l'adresse IP ou le courriel qu'elle contient n'est pas gardé. */
export function empreinteCle(cle: string): string {
  return createHash('sha256').update(cle, 'utf8').digest('hex');
}

/** Retourne true si l'action est permise, et la comptabilise. */
export async function autoriser(
  cle: string,
  maximum: number,
  fenetreMs: number,
  options?: OptionsStockage,
): Promise<boolean> {
  if (!(fenetreMs > 0 && fenetreMs <= FENETRE_MAX_MS)) {
    throw new RangeError(`Fenêtre de limitation hors bornes : ${fenetreMs} ms (une heure au plus).`);
  }
  const maintenant = maintenantDe(options);
  const depuis = new Date(maintenant.getTime() - fenetreMs);
  const empreinte = empreinteCle(cle);
  return stockageDe(options).transaction((d) => d.limitation.compter(empreinte, maximum, depuis, maintenant));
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
