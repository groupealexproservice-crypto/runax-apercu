/**
 * Bilans de récupération : un par jour et par personne, saisi par elle. Le jour est celui de Montréal, lu par le
 * serveur. Le compte est verrouillé pendant l'écriture : un bilan ne peut pas survivre à la suppression du compte.
 */
import type { BilanRecuperation } from '@/lib/domain/recuperation';
import { dateDuJour } from '@/lib/domain/validation';
import { maintenantDe, stockageDe, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { BilanRecuperationStocke } from './modele';

export function versBilan(bilan: BilanRecuperationStocke): BilanRecuperation {
  return {
    date: bilan.dateBilan,
    fatigue: bilan.fatigue,
    sommeilMin: bilan.sommeilMin,
    qualiteSommeil: bilan.qualiteSommeil,
    note: bilan.note,
  };
}

export async function bilansDe(usagerId: string, options?: OptionsStockage): Promise<BilanRecuperation[]> {
  return (await stockageDe(options).lire((d) => d.bilansRecuperation.deAthlete(usagerId))).map(versBilan);
}

/** Enregistre le bilan du jour. Un second envoi le même jour remplace le premier. */
export async function enregistrerBilanDuJour(
  usagerId: string,
  valeur: Omit<BilanRecuperation, 'date'>,
  options?: OptionsStockage,
): Promise<void> {
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    if (!(await d.usagers.verrouiller(usagerId))) throw ErreurMetier.traduite('account.errors.accountNotFound');
    await d.bilansRecuperation.enregistrer({
      athleteId: usagerId,
      dateBilan: dateDuJour(maintenant),
      ...valeur,
      saisiLe: maintenant.toISOString(),
    });
  });
}
