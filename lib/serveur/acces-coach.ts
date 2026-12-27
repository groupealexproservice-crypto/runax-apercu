import type { Depots, OptionsStockage } from './depots';
import { stockageDe } from './depots';
import type { AffectationStockee } from './modele';

/** Garde acteur/sujet dans le même snapshot que la lecture protégée. */
export async function coachSuitAthlete(d: Depots, coachId: string, athleteId: string): Promise<boolean> {
  return (await suiviActifDe(d, coachId, athleteId)) !== null;
}

/** Début du suivi, à son acceptation. Ce qui date d'avant appartient à un suivi précédent. */
export function debutDuSuivi(affectation: AffectationStockee): string {
  return affectation.repondueLe ?? affectation.proposeeLe;
}

/** Ce qui a été créé pendant ce suivi, et non pendant un suivi précédent du même couple. */
export function dateDuSuivi(affectation: AffectationStockee, creeLe: string): boolean {
  const debut = Date.parse(debutDuSuivi(affectation));
  const creation = Date.parse(creeLe);
  return Number.isFinite(debut) && Number.isFinite(creation) && creation >= debut;
}

/** Suivi actif de ce couple, ou null : rôle retiré, suivi terminé, ou jamais accepté. */
export async function suiviActifDe(d: Depots, coachId: string, athleteId: string): Promise<AffectationStockee | null> {
  if (!(await d.coachs.parUsager(coachId))) return null;
  return (
    (await d.affectations.deAthlete(athleteId)).find((a) => a.coachId === coachId && a.statut === 'active') ?? null
  );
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
