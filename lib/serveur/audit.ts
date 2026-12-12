/**
 * Journal d'audit côté serveur.
 *
 * Une entrée est écrite dans la même transaction que l'action qu'elle décrit : une décision ne peut pas
 * exister sans sa trace, ni une trace sans sa décision. Si l'action échoue, rien n'est écrit.
 */

import { randomUUID } from 'node:crypto';
import {
  trierEvenements,
  type ActionAudit,
  type EvenementAudit,
  type RoleActeur,
  type TypeCibleAudit,
} from '@/lib/domain/audit';
import type { Vue } from '@/lib/domain/communaute';
import { ErreurMetier } from './erreurs';
import { magasin } from './magasin';
import type { Donnees } from './modele';

/** Nombre d'entrées affichées à l'équipe. Le journal complet reste dans le fichier de données. */
export const LIMITE_JOURNAL = 200;

export interface NouvelEvenement {
  action: ActionAudit;
  acteurId: string;
  acteurRole: RoleActeur;
  cibleType: TypeCibleAudit;
  cibleId: string;
  signalementId?: string | null;
}

/** À appeler dans une transaction du magasin, une fois l'action réussie. */
export function noterEvenement(
  donnees: Donnees,
  nouvel: NouvelEvenement,
  maintenant: Date = new Date(),
): EvenementAudit {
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
  donnees.audit ??= [];
  donnees.audit.push(evenement);
  return evenement;
}

/** Les décisions les plus récentes. Réservé à l'équipe RUNAX. */
export async function journalPourEquipe(vue: Vue, limite: number = LIMITE_JOURNAL): Promise<EvenementAudit[]> {
  if (!vue.estAdmin) throw new ErreurMetier('Accès réservé à l’équipe RUNAX.');
  const donnees = await magasin.lire();
  return trierEvenements(donnees.audit ?? []).slice(0, limite);
}
