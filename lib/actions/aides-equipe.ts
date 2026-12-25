/**
 * Ce que partagent les gestes de l'équipe sur les challenges collectifs, leurs partenaires et leurs tirages. Ce module
 * n'est pas une action serveur. Pages et réponses en français.
 */
import type { Vue } from '@/lib/domain/communaute';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';
import type { EtatForm } from './formulaire';

export const MESSAGE_EQUIPE = `Action réservée à l’équipe ${MARQUE}.`;
export const GESTE_INCONNU = 'Geste inconnu.';

/** La vue de la personne si elle est de l'équipe ; null sinon. Le serveur vérifie de nouveau à chaque geste. */
export async function equipe(): Promise<Vue | null> {
  const usager = await usagerCourant();
  return usager?.estAdmin ? vueDe(usager) : null;
}

/** Refus du serveur, avec ce qui était écrit ; une erreur inattendue (ou la redirection de Next) remonte. */
export function refus(erreur: unknown, valeurs?: Record<string, string>): EtatForm {
  if (erreur instanceof ErreurMetier) return { message: erreur.message, ...(valeurs ? { valeurs } : {}) };
  throw erreur;
}
