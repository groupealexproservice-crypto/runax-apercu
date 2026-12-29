/**
 * Approbations des protocoles de test (docs/performance-lab.md). L'équipe note qui a approuvé quelle version, quand et
 * sur quelle pièce ; le contenu des protocoles est dans le code (lib/domain/protocoles.ts).
 */
import { randomUUID } from 'node:crypto';
import type { Vue } from '@/lib/domain/communaute';
import type { Approbation, ApprobationValidee } from '@/lib/domain/protocoles';
import { exigerEquipe } from './acces-equipe';
import { noterEvenement } from './audit';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';

export async function approbationsLues(d: Depots): Promise<Approbation[]> {
  return (await d.approbationsProtocoles.liste({}, { recentes: true })).map(
    ({ consigneParId: _, ...approbation }) => approbation,
  );
}

export async function approbationsPourEquipe(vue: Vue, options?: OptionsStockage): Promise<Approbation[]> {
  exigerEquipe(vue);
  return stockageDe(options).lire(approbationsLues);
}

/** Note une approbation. Une version déjà approuvée ne l'est pas deux fois : on retire d'abord l'ancienne. */
export async function approuverProtocole(
  vue: Vue,
  valide: ApprobationValidee,
  options?: OptionsStockage,
): Promise<string> {
  const acteurId = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  const id = randomUUID();
  await stockageDe(options).transaction(async (d) => {
    const nouvelle = await d.approbationsProtocoles.insererSiNouveau({
      id,
      ...valide,
      consigneParId: acteurId,
      creeLe: maintenant.toISOString(),
      retireeLe: null,
    });
    if (!nouvelle) throw ErreurMetier.traduite('lab.save.alreadyApproved');
    const evenement = { action: 'protocole.approuver', cibleType: 'protocole', cibleId: valide.protocole } as const;
    await noterEvenement(d, { ...evenement, acteurId, acteurRole: 'administrateur' }, maintenant);
  });
  return id;
}

/** Retire une approbation : le protocole n'est plus proposé. Les tests déjà faits restent. */
export async function retirerApprobation(vue: Vue, id: string, options?: OptionsStockage): Promise<void> {
  const acteurId = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const approbation = await d.approbationsProtocoles.trouver({ id, retireeLe: null }, { verrouiller: true });
    if (!approbation) throw ErreurMetier.traduite('lab.save.notFound');
    await d.approbationsProtocoles.modifier({ id }, { retireeLe: maintenant.toISOString() });
    const evenement = { action: 'protocole.retirer', cibleType: 'protocole', cibleId: approbation.protocole } as const;
    await noterEvenement(d, { ...evenement, acteurId, acteurRole: 'administrateur' }, maintenant);
  });
}
