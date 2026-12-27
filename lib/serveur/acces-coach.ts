import type { Depots, OptionsStockage } from './depots';
import { stockageDe } from './depots';

/** Garde acteur/sujet dans le même snapshot que la lecture protégée. */
export async function coachSuitAthlete(d: Depots, coachId: string, athleteId: string): Promise<boolean> {
  if (!(await d.coachs.parUsager(coachId))) return false;
  return (await d.affectations.deAthlete(athleteId)).some((a) => a.coachId === coachId && a.statut === 'active');
}

/** Dernière garde de réponse : vérifier le lien exact et le rôle après collecte. */
export async function suiviCoachActif(
  coachId: string,
  affectationId: string,
  options?: OptionsStockage,
): Promise<boolean> {
  return stockageDe(options).lire(async (d) => {
    if (!(await d.coachs.parUsager(coachId))) return false;
    const a = await d.affectations.parId(affectationId);
    return a !== null && a.coachId === coachId && a.statut === 'active';
  });
}
