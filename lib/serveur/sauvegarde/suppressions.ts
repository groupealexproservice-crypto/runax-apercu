/**
 * Réapplication des suppressions de comptes après une restauration (C3, étape 6 de docs/sauvegardes.md). Une
 * sauvegarde restaurée peut contenir des comptes supprimés depuis : ils doivent disparaître à nouveau, avec tout ce qui
 * en découle, avant la remise en service.
 *
 * Sources des suppressions, à combiner :
 * - le journal de l'équipe de l'ancienne base, si elle est encore lisible (entrées « compte.supprimer ») ;
 * - les journaux du serveur gardés par l'hébergeur, qui portent une ligne par suppression
 *   (lib/serveur/journal-suppressions.ts).
 *
 * L'opération est idempotente : un compte déjà absent est compté, pas retraité. Chaque suppression réappliquée
 * retrouve son entrée d'origine dans le journal de l'équipe (même identifiant, même date). Rien n'est affiché d'autre
 * que des nombres.
 */
import type { Depots, Stockage } from '../depots';
import { retirerCompte } from '../comptes';
import { exigerCopieFictive } from './fermeture';
import { suppressionDepuisEvenement, type SuppressionCompte } from '../journal-suppressions';

export interface BilanReapplication {
  /** Suppressions distinctes reçues des sources. */
  lues: number;
  /** Comptes présents dans la base restaurée, supprimés à nouveau (ou qui le seraient, en essai). */
  reappliquees: number;
  /** Comptes déjà absents : supprimés avant la sauvegarde, ou déjà traités par un passage précédent. */
  dejaAbsentes: number;
}

/** Fusionne les sources : une suppression vue deux fois ne compte qu'une fois ; ordre chronologique. */
export function fusionnerSuppressions(...sources: readonly SuppressionCompte[][]): SuppressionCompte[] {
  const parEvenement = new Map<string, SuppressionCompte>();
  for (const source of sources) for (const s of source) parEvenement.set(s.evenementId, s);
  return [...parEvenement.values()].sort(
    (a, b) => a.supprimeLe.localeCompare(b.supprimeLe) || a.evenementId.localeCompare(b.evenementId),
  );
}

/** Suppressions inscrites au journal de l'équipe d'une base (l'ancienne base, avant la restauration). */
export async function suppressionsDuJournal(stockage: Stockage): Promise<SuppressionCompte[]> {
  return (await stockage.lire((d) => d.audit.suppressionsDeComptes())).map(suppressionDepuisEvenement);
}

async function reappliquerUne(d: Depots, s: SuppressionCompte): Promise<void> {
  await retirerCompte(d, s.compteId, new Date(s.supprimeLe));
  await d.audit.inserer({
    id: s.evenementId,
    creeLe: s.supprimeLe,
    action: 'compte.supprimer',
    acteurId: s.compteId,
    acteurRole: 'membre',
    cibleType: 'compte',
    cibleId: s.compteId,
    signalementId: null,
  });
}

/**
 * Supprime à nouveau, dans la base restaurée, chaque compte de la liste qui s'y trouve encore. Une transaction par
 * compte : une interruption laisse les comptes déjà traités supprimés, et un nouveau passage reprend là où il s'est
 * arrêté. En essai, rien n'est écrit.
 */
export async function reappliquerSuppressions(
  stockage: Stockage,
  suppressions: readonly SuppressionCompte[],
  options: { essai?: boolean } = {},
): Promise<BilanReapplication> {
  if (!options.essai) await exigerCopieFictive(stockage);
  const liste = fusionnerSuppressions([...suppressions]);
  let reappliquees = 0;
  let dejaAbsentes = 0;
  for (const s of liste) {
    const present = options.essai
      ? (await stockage.lire((d) => d.usagers.parId(s.compteId))) !== null
      : await stockage.transaction(async (d) => {
          if (!(await d.usagers.verrouiller(s.compteId))) return false;
          await reappliquerUne(d, s);
          return true;
        });
    if (present) reappliquees += 1;
    else dejaAbsentes += 1;
  }
  return { lues: liste.length, reappliquees, dejaAbsentes };
}
