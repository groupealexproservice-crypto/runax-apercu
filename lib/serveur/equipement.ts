/**
 * Chaussures d'une personne. Elle seule les lit et les change : aucune lecture de coach, d'équipe ou de communauté ne
 * passe par ici. Les kilomètres se recalculent depuis le journal à chaque lecture.
 */
import { randomUUID } from 'node:crypto';
import { CHAUSSURES_MAX, sePorte, usageParPaire } from '@/lib/domain/equipement';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import { versJournal, type SortieJournal } from './journal';
import type { ChaussureStockee } from './modele-decrit';

export interface Chaussure {
  id: string;
  nom: string;
  /** Distance totale, avec ce qu'elle avait déjà couru à son ajout. */
  distanceM: number;
  sorties: number;
  rangee: boolean;
}

export interface EquipementDe {
  chaussures: Chaussure[];
  /** Dernières sorties à pied sans paire, de la plus récente à la plus ancienne. */
  sansPaire: SortieJournal[];
  /** Paire de chaque sortie qui en porte une. */
  paireDe: Record<string, string>;
}

const SANS_PAIRE_MAX = 20;

async function paireDeUsager(d: Depots, usagerId: string, id: string): Promise<ChaussureStockee> {
  const paire = await d.chaussures.trouver({ id, usagerId }, { verrouiller: true });
  if (!paire) throw ErreurMetier.traduite('gear.notFound');
  return paire;
}

export async function equipementDe(usagerId: string, options?: OptionsStockage): Promise<EquipementDe> {
  return stockageDe(options).lire(async (d) => {
    const journal = versJournal(await d.sorties.deAuteur(usagerId));
    const liens = await d.sortiesChaussures.liste({ usagerId });
    const usage = usageParPaire(journal, liens);
    const paireDe = Object.fromEntries(liens.map((lien) => [lien.sortieId, lien.chaussureId]));
    return {
      chaussures: (await d.chaussures.liste({ usagerId })).map((paire) => ({
        id: paire.id,
        nom: paire.nom,
        distanceM: paire.distanceInitialeM + (usage.get(paire.id)?.metres ?? 0),
        sorties: usage.get(paire.id)?.sorties ?? 0,
        rangee: paire.rangeeLe !== null,
      })),
      sansPaire: journal
        .filter(
          (sortie) =>
            sortie.doublonDe === null &&
            sePorte(sortie) &&
            !paireDe[sortie.id] &&
            !journal.some((copie) => copie.doublonDe === sortie.id && paireDe[copie.id]),
        )
        .slice(0, SANS_PAIRE_MAX),
      paireDe,
    };
  });
}

export async function ajouterChaussure(
  usagerId: string,
  champs: { nom: string; distanceInitialeM: number },
  options?: OptionsStockage,
): Promise<string> {
  const id = randomUUID();
  await stockageDe(options).transaction(async (d) => {
    if (!(await d.usagers.verrouiller(usagerId))) throw ErreurMetier.traduite('account.errors.accountNotFound');
    if ((await d.chaussures.compter({ usagerId })) >= CHAUSSURES_MAX) {
      throw ErreurMetier.traduite('gear.tooMany', { max: CHAUSSURES_MAX });
    }
    await d.chaussures.inserer({
      id,
      usagerId,
      nom: champs.nom,
      distanceInitialeM: champs.distanceInitialeM,
      ajouteeLe: maintenantDe(options).toISOString(),
      rangeeLe: null,
    });
  });
  return id;
}

/** Range une paire qui ne sert plus, ou la reprend. Rangée, elle garde ses kilomètres et ne se propose plus. */
export async function rangerChaussure(
  usagerId: string,
  id: string,
  ranger: boolean,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const paire = await paireDeUsager(d, usagerId, id);
    if ((paire.rangeeLe !== null) === ranger) return;
    await d.chaussures.modifier({ id }, { rangeeLe: ranger ? maintenantDe(options).toISOString() : null });
  });
}

export async function supprimerChaussure(usagerId: string, id: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    await paireDeUsager(d, usagerId, id);
    await d.chaussures.supprimer({ id });
  });
}

/** Dit avec quelle paire ces sorties ont été faites ; null retire la paire. Tout passe, ou rien. */
export async function attribuerChaussure(
  usagerId: string,
  sortieIds: readonly string[],
  chaussureId: string | null,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    if (!(await d.usagers.verrouiller(usagerId))) throw ErreurMetier.traduite('account.errors.accountNotFound');
    if (chaussureId !== null) await paireDeUsager(d, usagerId, chaussureId);
    const siennes = new Map((await d.sorties.deAuteur(usagerId)).map((sortie) => [sortie.id, sortie]));
    for (const sortieId of new Set(sortieIds)) {
      const sortie = siennes.get(sortieId);
      if (!sortie) throw ErreurMetier.traduite('run.save.notFound');
      if (chaussureId === null) {
        await d.sortiesChaussures.supprimer({ sortieId });
      } else {
        if (!sePorte(sortie)) throw ErreurMetier.traduite('gear.notOnFoot');
        await d.sortiesChaussures.enregistrer({ sortieId, usagerId, chaussureId });
      }
    }
  });
}

/** Pour l'export du compte. */
export async function equipementPourExport(d: Depots, usagerId: string): Promise<Record<string, unknown>> {
  return {
    chaussures: await d.chaussures.liste({ usagerId }),
    sorties: await d.sortiesChaussures.liste({ usagerId }),
  };
}
