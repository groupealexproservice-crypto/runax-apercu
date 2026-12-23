/**
 * Journal d'audit côté serveur.
 *
 * Une entrée est écrite dans la même transaction que l'action qu'elle décrit : une décision ne peut pas
 * exister sans sa trace, ni une trace sans sa décision. Si l'action échoue, rien n'est écrit.
 */

import { randomUUID } from 'node:crypto';
import { type ActionAudit, type EvenementAudit, type RoleActeur, type TypeCibleAudit } from '@/lib/domain/audit';
import type { Vue } from '@/lib/domain/communaute';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';

/** Nombre d'entrées affichées à l'équipe. Le journal complet reste dans le stockage. */
export const LIMITE_JOURNAL = 200;

export interface NouvelEvenement {
  action: ActionAudit;
  acteurId: string;
  acteurRole: RoleActeur;
  cibleType: TypeCibleAudit;
  cibleId: string;
  signalementId?: string | null;
}

/** À appeler dans la transaction de l'action, une fois l'action réussie. */
export async function noterEvenement(
  d: Depots,
  nouvel: NouvelEvenement,
  maintenant: Date = new Date(),
): Promise<EvenementAudit> {
  const evenement: EvenementAudit = {
    id: randomUUID(),
    creeLe: maintenant.toISOString(),
    action: nouvel.action,
    acteurId: nouvel.acteurId,
    acteurRole: nouvel.acteurRole,
    cibleType: nouvel.cibleType,
    cibleId: nouvel.cibleId,
    signalementId: nouvel.signalementId ?? null,
  };
  await d.audit.inserer(evenement);
  return evenement;
}

/** Les décisions les plus récentes. Réservé à l'équipe. */
export async function journalPourEquipe(
  vue: Vue,
  limite: number = LIMITE_JOURNAL,
  options?: OptionsStockage,
): Promise<EvenementAudit[]> {
  if (!vue.estAdmin) throw new ErreurMetier(`Accès réservé à l’équipe ${MARQUE}.`);
  return stockageDe(options).lire((d) => d.audit.recents(limite));
}
