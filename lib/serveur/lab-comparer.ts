/**
 * Comparateur du laboratoire : les sorties, les tests et les comparaisons gardées d'une personne, pour elle seule. Aucun
 * coach, aucun autre membre et aucun moteur ne lit ces lignes. Les sorties venues de Strava n'y entrent pas.
 */
import { randomUUID } from 'node:crypto';
import { peutPartager, type OrigineSortie } from '@/lib/domain/sorties';
import { COMPARAISONS_MAX, VENTS } from '@/lib/performance-lab/comparateur-bornes';
import type { Conditions, SortieComparee, TestCompare } from '@/lib/performance-lab/comparateur';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import { versJournal } from './journal';

export interface SortieDuComparateur extends SortieComparee {
  titre: string;
  origine: OrigineSortie;
}

export interface ComparaisonGardee {
  id: string;
  sortieAId: string;
  sortieBId: string;
  note: string;
  creeLe: string;
}

export interface Comparateur {
  /** De la plus récente à la plus ancienne. */
  sorties: SortieDuComparateur[];
  tests: TestCompare[];
  gardees: ComparaisonGardee[];
}

const recentes = (a: { date: string; id: string }, b: { date: string; id: string }) =>
  b.date.localeCompare(a.date) || a.id.localeCompare(b.id);

export async function lireComparateur(usagerId: string, options?: OptionsStockage): Promise<Comparateur> {
  return stockageDe(options).lire(async (d) => {
    // Strava sort avant la recherche des doublons : une sortie autorisée n'est jamais écartée au profit de la sienne.
    const siennes = (await d.sorties.deAuteur(usagerId)).filter(({ origine }) => peutPartager(origine));
    const conditions = new Map((await d.labConditions.liste({ usagerId })).map((c) => [c.sortieId, c]));
    return {
      sorties: versJournal(siennes)
        .map((s) => ({
          id: s.id,
          date: s.date,
          titre: s.titre,
          type: s.type,
          sport: s.sport,
          terrain: s.terrain,
          distanceM: s.distanceM,
          dureeS: s.dureeS,
          deniveleM: s.deniveleM,
          rpe: s.rpe,
          origine: s.origine,
          doublonDe: s.doublonDe,
          temperatureC: conditions.get(s.id)?.temperatureC ?? null,
          vent: VENTS.find((vent) => vent === conditions.get(s.id)?.vent) ?? null,
        }))
        .sort(recentes),
      tests: (await d.labTests.liste({ usagerId }))
        .map(({ id, protocole, date, distanceM, dureeS, contexte, valideHumain }) => ({
          id,
          protocole,
          date,
          distanceM,
          dureeS,
          contexte,
          valideHumain,
        }))
        .sort(recentes),
      gardees: (await d.labComparaisons.liste({ usagerId }))
        .map(({ id, sortieAId, sortieBId, note, creeLe }) => ({ id, sortieAId, sortieBId, note, creeLe }))
        .sort((a, b) => b.creeLe.localeCompare(a.creeLe) || a.id.localeCompare(b.id)),
    };
  });
}

/** Une sortie de cette personne, verrouillée. Refuse aussi une sortie de Strava : le comparateur ne la montre pas. */
async function exigerSortie(d: Depots, usagerId: string, sortieId: string): Promise<void> {
  const sortie = await d.sorties.parId(sortieId, { verrouiller: true });
  if (!sortie || sortie.auteurId !== usagerId || !peutPartager(sortie.origine)) {
    throw ErreurMetier.traduite('lab.runMissing');
  }
}

/** Note la température et le vent d'une sortie. Les deux vides, la ligne s'efface. */
export async function noterConditions(
  usagerId: string,
  sortieId: string,
  { temperatureC, vent }: Conditions,
  options?: OptionsStockage,
): Promise<void> {
  const modifieLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    await exigerSortie(d, usagerId, sortieId);
    if (temperatureC === null && vent === null) await d.labConditions.supprimer({ sortieId });
    else await d.labConditions.enregistrer({ sortieId, usagerId, temperatureC, vent, modifieLe });
  });
}

/** Garde une paire de sorties et sa note. La même paire, dans un sens ou dans l'autre, ne fait qu'une ligne. */
export async function garderComparaison(
  usagerId: string,
  { sorties: [une, autre], note }: { sorties: readonly [string, string]; note: string },
  options?: OptionsStockage,
): Promise<void> {
  if (une === autre) throw ErreurMetier.traduite('lab.sameRun');
  const [sortieAId, sortieBId] = une < autre ? [une, autre] : [autre, une];
  const creeLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    // La limite et la paire se lisent sous le verrou du compte : deux envois en même temps ne se doublent pas.
    if (!(await d.usagers.verrouiller(usagerId))) throw ErreurMetier.traduite('account.errors.accountNotFound');
    await exigerSortie(d, usagerId, sortieAId);
    await exigerSortie(d, usagerId, sortieBId);
    const gardee = await d.labComparaisons.trouver({ usagerId, sortieAId, sortieBId });
    if (gardee) {
      await d.labComparaisons.modifier({ id: gardee.id }, { note });
      return;
    }
    if ((await d.labComparaisons.compter({ usagerId })) >= COMPARAISONS_MAX) {
      throw ErreurMetier.traduite('lab.comparisonLimit', { max: COMPARAISONS_MAX });
    }
    await d.labComparaisons.inserer({ id: randomUUID(), usagerId, sortieAId, sortieBId, note, creeLe });
  });
}

export async function retirerComparaison(
  usagerId: string,
  comparaisonId: string,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const gardee = await d.labComparaisons.trouver({ id: comparaisonId, usagerId }, { verrouiller: true });
    if (!gardee) throw ErreurMetier.traduite('lab.comparisonNotFound');
    await d.labComparaisons.supprimer({ id: comparaisonId });
  });
}
