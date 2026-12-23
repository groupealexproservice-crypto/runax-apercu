/**
 * Bilans de récupération : un par jour et par personne, saisi par elle. Le jour est celui de Montréal, lu par le
 * serveur. Le compte est verrouillé pendant l'écriture : un bilan ne peut pas survivre à la suppression du compte.
 *
 * Accord « recuperation » (migration 0019), à la version actuelle du texte : sans lui, aucun bilan n'est gardé, aucune
 * alerte de santé n'est calculée et le coach ne lit rien. Avec lui, le coach ne lit que la durée du sommeil
 * (bilansPourCoach), jamais la fatigue, la qualité du sommeil ni la note. La personne relit toujours ses bilans gardés.
 */
import { accordEnCours } from '@/lib/domain/consentements';
import type { BilanRecuperation } from '@/lib/domain/recuperation';
import { dateDuJour } from '@/lib/domain/validation';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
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

/** L'accord « recuperation » est-il en cours, à la version actuelle du texte ? */
export async function recuperationPermise(d: Depots, usagerId: string): Promise<boolean> {
  return accordEnCours(await d.consentements.de(usagerId), 'recuperation') !== null;
}

export async function bilansDe(usagerId: string, options?: OptionsStockage): Promise<BilanRecuperation[]> {
  return (await stockageDe(options).lire((d) => d.bilansRecuperation.deAthlete(usagerId))).map(versBilan);
}

/**
 * Ce que le coach lit des bilans d'une personne qu'il suit : la date et la durée du sommeil, pour la moyenne. Rien sans
 * l'accord « recuperation ».
 */
export async function bilansPourCoach(athleteId: string, options?: OptionsStockage): Promise<BilanRecuperation[]> {
  return stockageDe(options).lire(async (d) => {
    if (!(await recuperationPermise(d, athleteId))) return [];
    return (await d.bilansRecuperation.deAthlete(athleteId)).map((bilan) => ({
      date: bilan.dateBilan,
      fatigue: null,
      sommeilMin: bilan.sommeilMin,
      qualiteSommeil: null,
      note: null,
    }));
  });
}

/** Enregistre le bilan du jour. Un second envoi le même jour remplace le premier. Refusé sans l'accord. */
export async function enregistrerBilanDuJour(
  usagerId: string,
  valeur: Omit<BilanRecuperation, 'date'>,
  options?: OptionsStockage,
): Promise<void> {
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    if (!(await d.usagers.verrouiller(usagerId))) throw ErreurMetier.traduite('account.errors.accountNotFound');
    if (!(await recuperationPermise(d, usagerId))) throw ErreurMetier.traduite('recovery.consentRequired');
    await d.bilansRecuperation.enregistrer({
      athleteId: usagerId,
      dateBilan: dateDuJour(maintenant),
      ...valeur,
      saisiLe: maintenant.toISOString(),
    });
  });
}
