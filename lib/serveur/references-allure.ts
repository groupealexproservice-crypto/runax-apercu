/**
 * Allure de référence d'une personne (lib/domain/references-allure.ts, table references_allure). Son journal propose, elle
 * adopte, et chaque version reste pour y revenir. Pendant un suivi, une référence plus rapide que celle en vigueur attend
 * l'accord du coach ; une alerte de suivi ouverte fait attendre cet accord.
 */
import { randomUUID } from 'node:crypto';
import { performancesDuJournal } from '@/lib/domain/allures';
import { rapprocherSorties } from '@/lib/domain/doublons';
import {
  choixDuJournal,
  plusRapideQue,
  type DemandeReference,
  type PerformanceDatee,
  type ReferenceDuCompte,
  type StatutReference,
  type VersionReference,
} from '@/lib/domain/references-allure';
import { usageIaAutorise } from '@/lib/domain/sorties';
import { duSuivi, suiviEnCours } from './acces-coach';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { ReferenceAllureStockee } from './modele-decrit';
import { alerteEnAttente } from './pilotage';
import { suiviDuCoach, suiviVerrouille } from './plans-enregistres';

type Lignes = readonly ReferenceAllureStockee[];

const lignesDe = (d: Depots, usagerId: string) => d.referencesAllure.liste({ usagerId }, { recentes: true });
const enStatut = (lignes: Lignes, statut: StatutReference) => lignes.find((ligne) => ligne.statut === statut) ?? null;

/** Les performances du journal. Strava est écarté d'abord : l'autre enregistrement d'une même sortie compte alors. */
async function performancesDe(d: Depots, usagerId: string) {
  const permises = (await d.sorties.deAuteur(usagerId)).filter(({ origine }) => usageIaAutorise(origine));
  return performancesDuJournal(rapprocherSorties(permises));
}

const performanceDe = ({ distanceM, dureeS, realiseeLe }: ReferenceAllureStockee): PerformanceDatee => ({
  distanceM,
  dureeS,
  date: realiseeLe,
});
const versVersion = (ligne: ReferenceAllureStockee): VersionReference => ({
  ...performanceDe(ligne),
  ...{ id: ligne.id, version: ligne.version, statut: ligne.statut, origine: ligne.origine, sortieId: ligne.sortieId },
  ...{ demandeeLe: ligne.creeLe, decideeLe: ligne.decideeLe },
});

/** Ce que la page montrait : la dernière version, celle en vigueur et celle qui attend. */
const repere = (lignes: Lignes) =>
  [lignes[0], enStatut(lignes, 'en-vigueur'), enStatut(lignes, 'a-valider')].map((l) => l?.version ?? 0).join('.');

/** La référence de la personne, ce que son journal propose, et l'historique. */
export async function referenceDe(usagerId: string, options?: OptionsStockage): Promise<ReferenceDuCompte> {
  return stockageDe(options).lire(async (d) => {
    const lignes = await lignesDe(d, usagerId);
    const [enVigueur, attente] = [enStatut(lignes, 'en-vigueur'), enStatut(lignes, 'a-valider')];
    const suivi = await suiviEnCours(d, usagerId);
    const performances = (await performancesDe(d, usagerId)).map(({ id, titre, date, distanceM, dureeS }) => ({
      ...{ sortieId: id, titre, date, distanceM, dureeS },
    }));
    const [meilleure] = performances;
    return {
      vu: repere(lignes),
      enVigueur: enVigueur && versVersion(enVigueur),
      attente: attente && { ...versVersion(attente), suiviTermine: suivi === null || !duSuivi(suivi, attente) },
      choix: choixDuJournal(performances),
      plusRapide: meilleure && enVigueur && plusRapideQue(meilleure, enVigueur) ? meilleure : null,
      coach: suivi !== null,
      historique: lignes.map(versVersion),
    };
  });
}

/**
 * La personne adopte une performance de son journal (« sortie:<id> ») ou reprend une version d'avant (« version:<id> »).
 * Plus rapide que la référence en vigueur pendant un suivi, elle devient une demande au coach ; sinon elle s'applique.
 */
export async function adopterReference(
  usagerId: string,
  { source, vu }: { source: string; vu: string },
  options?: OptionsStockage,
): Promise<'en-vigueur' | 'a-valider'> {
  const creeLe = maintenantDe(options).toISOString();
  return stockageDe(options).transaction(async (d) => {
    await d.usagers.verrouiller(usagerId);
    const lignes = await lignesDe(d, usagerId);
    if (vu !== repere(lignes)) throw ErreurMetier.traduite('plan.reference.changed');
    const ancienne = lignes.find(({ id }) => source === `version:${id}`);
    const sortie = (await performancesDe(d, usagerId)).find(({ id }) => source === `sortie:${id}`);
    const choisie = ancienne
      ? { ...performanceDe(ancienne), sortieId: ancienne.sortieId, origine: 'retour' as const }
      : sortie && { ...sortie, sortieId: sortie.id, origine: 'journal' as const };
    if (!choisie) throw ErreurMetier.traduite('plan.reference.notFound');
    const { distanceM, dureeS, date: realiseeLe, sortieId, origine } = choisie;
    const [enVigueur, attente] = [enStatut(lignes, 'en-vigueur'), enStatut(lignes, 'a-valider')];
    if (enVigueur?.distanceM === distanceM && enVigueur.dureeS === dureeS && enVigueur.realiseeLe === realiseeLe) {
      throw ErreurMetier.traduite('plan.reference.same');
    }
    const suivi = enVigueur && plusRapideQue(choisie, enVigueur) ? await suiviVerrouille(d, usagerId) : null;
    const statut = suivi ? 'a-valider' : 'en-vigueur';
    // Un nouveau choix remplace la demande en attente ; il ne remplace la référence en vigueur que s'il s'applique.
    for (const remplacee of [attente, suivi ? null : enVigueur]) {
      if (!remplacee) continue;
      const fin = { statut: 'remplacee' as const, decideeLe: remplacee.decideeLe ?? creeLe };
      await d.referencesAllure.modifier({ id: remplacee.id }, fin);
    }
    await d.referencesAllure.inserer({
      ...{ id: randomUUID(), usagerId, version: (lignes[0]?.version ?? 0) + 1, statut, origine },
      ...{ distanceM, dureeS, realiseeLe, sortieId },
      ...{ affectationId: suivi?.id ?? null, coachId: suivi?.coachId ?? null },
      ...{ creeLe, decideeLe: suivi ? null : creeLe },
    });
    return statut;
  });
}

/** La demande qui attend ce coach pendant ce suivi : la performance, et celle en vigueur. Null sinon. */
export async function referencePourCoach(
  coachId: string,
  affectationId: string,
  options?: OptionsStockage,
): Promise<DemandeReference | null> {
  return stockageDe(options).lire(async (d) => {
    if ((await d.coachs.parUsager(coachId)) === null) return null;
    const suivi = await d.affectations.parId(affectationId);
    if (!suivi || suivi.coachId !== coachId || suivi.statut !== 'active') return null;
    const lignes = await lignesDe(d, suivi.athleteId);
    const [enVigueur, attente] = [enStatut(lignes, 'en-vigueur'), enStatut(lignes, 'a-valider')];
    if (!attente || !duSuivi(suivi, attente)) return null;
    return { id: attente.id, demandee: performanceDe(attente), enVigueur: enVigueur && performanceDe(enVigueur) };
  });
}

/** Le coach accepte ou refuse la demande qu'il a lue. Un refus laisse la référence en vigueur. */
export async function deciderReference(
  coachId: string,
  affectationId: string,
  { referenceId, accepter }: { referenceId: string; accepter: boolean },
  options?: OptionsStockage,
): Promise<void> {
  const decideeLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    const suivi = await suiviDuCoach(d, coachId, affectationId);
    const lignes = await lignesDe(d, suivi.athleteId);
    const attente = enStatut(lignes, 'a-valider');
    if (attente?.id !== referenceId || !duSuivi(suivi, attente)) throw ErreurMetier.traduite('plan.reference.gone');
    if (accepter) {
      if (await alerteEnAttente(d, suivi)) throw ErreurMetier.traduite('plan.reference.alert');
      const enVigueur = enStatut(lignes, 'en-vigueur');
      if (enVigueur) await d.referencesAllure.modifier({ id: enVigueur.id }, { statut: 'remplacee' });
    }
    await d.referencesAllure.modifier({ id: attente.id }, { statut: accepter ? 'en-vigueur' : 'refusee', decideeLe });
  });
}

/** Efface la référence, la demande en attente et tout l'historique. Les sorties et les plans restent. */
export async function effacerReferences(usagerId: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    await d.usagers.verrouiller(usagerId);
    await d.referencesAllure.supprimer({ usagerId });
  });
}

/** Chaque version, pour l'export de la personne. */
export async function referencesPourExport(d: Depots, usagerId: string): Promise<Record<string, unknown>[]> {
  return (await d.referencesAllure.liste({ usagerId })).map((ligne) => ({
    ...{ version: ligne.version, statut: ligne.statut, origine: ligne.origine },
    ...{ distanceM: ligne.distanceM, dureeS: ligne.dureeS, realiseeLe: ligne.realiseeLe, sortieId: ligne.sortieId },
    ...{ affectationId: ligne.affectationId, creeLe: ligne.creeLe, decideeLe: ligne.decideeLe },
  }));
}
