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

/**
 * Ce qui a été créé pendant ce suivi, et non pendant un suivi précédent. À date égale, rien ne permet de trancher : la
 * réponse est non. Les écritures d'un suivi passent donc par instantDuSuivi, qui les date toujours après son début.
 */
export function dateDuSuivi(affectation: AffectationStockee, creeLe: string): boolean {
  const debut = Date.parse(debutDuSuivi(affectation));
  const creation = Date.parse(creeLe);
  return Number.isFinite(debut) && Number.isFinite(creation) && creation > debut;
}

/** L'instant présent, ou une milliseconde après la plus récente de ces dates si l'horloge n'a pas avancé ou recule. */
export function instantApres(dates: readonly (string | null)[], maintenant: Date): string {
  const passees = dates.map((date) => (date === null ? Number.NaN : Date.parse(date))).filter(Number.isFinite);
  return new Date(Math.max(maintenant.getTime(), ...passees.map((date) => date + 1))).toISOString();
}

/** Date d'une écriture faite pendant ce suivi. */
export function instantDuSuivi(affectation: AffectationStockee, maintenant: Date): string {
  return instantApres([debutDuSuivi(affectation)], maintenant);
}

/**
 * Début d'un nouveau suivi, après tout ce que la personne a déjà reçu de ce coach ou de ses alertes : la date suffit
 * alors à séparer les suivis, même avec une horloge en retard. Appelée sous le verrou du compte de la personne.
 */
export async function debutNouveauSuivi(d: Depots, coachId: string, athleteId: string, maintenant: Date) {
  const [suivis, programmes, messages, alertes, avis] = [
    await d.affectations.deAthlete(athleteId),
    await d.programmes.dePaire(coachId, athleteId),
    await d.messagesCoach.duFil(athleteId, coachId),
    await d.alertesSuivi.deAthlete(athleteId),
    await d.labAvis.liste({ athleteId }),
  ];
  return instantApres(
    [
      ...suivis.flatMap((a) => [a.repondueLe, a.termineeLe]),
      ...programmes.map((p) => p.creeLe),
      ...messages.map((m) => m.creeLe),
      ...avis.map((a) => a.creeLe),
      ...alertes.flatMap((a) => [a.detecteeLe, a.decideeLe]),
    ],
    maintenant,
  );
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
