/**
 * Bilans de récupération dans le temps, pour la personne seule (page « Récupération »). L'accord et les bilans sont lus
 * dans le même état des données : un accord retiré au même moment n'en laisse passer aucun.
 *
 * Sans accord en cours, rien n'est lu. Avec un accord donné sur un texte plus ancien, la page reçoit leur nombre, jamais
 * leur contenu. Avec l'accord au texte en vigueur, elle reçoit tous les bilans gardés de la personne, même saisis sous
 * l'accord précédent : montrer vide un jour qu'elle a rempli serait faux.
 */
import { accordActif, accordEnCours } from '@/lib/domain/consentements';
import type { BilanRecuperation } from '@/lib/domain/recuperation';
import {
  tendanceRecuperation,
  type PeriodeRecuperation,
  type TendanceRecuperation,
} from '@/lib/domain/tendance-recuperation';
import { dateDuJour } from '@/lib/domain/validation';
import { maintenantDe, stockageDe, type OptionsStockage } from './depots';
import { versBilan } from './recuperation';

export interface TendanceLue {
  /** Instant de l'accord en cours, même donné sur un texte plus ancien, ou nul. */
  accordeLe: string | null;
  /** Nombre de bilans gardés. */
  gardes: number;
  /** Nulle tant que l'accord ne porte pas sur le texte en vigueur. */
  lecture: {
    tendance: TendanceRecuperation;
    duJour: BilanRecuperation | null;
    /** Date du bilan le plus récent, dans la période ou avant. */
    dernier: string | null;
  } | null;
}

export async function lireTendance(
  usagerId: string,
  periode: PeriodeRecuperation,
  options?: OptionsStockage,
): Promise<TendanceLue> {
  const aujourdhui = dateDuJour(maintenantDe(options));
  return stockageDe(options).lire(async (d) => {
    const accords = await d.consentements.de(usagerId);
    const accord = accordActif(accords, 'recuperation');
    if (!accord) return { accordeLe: null, gardes: 0, lecture: null };
    const bilans = (await d.bilansRecuperation.deAthlete(usagerId)).map(versBilan);
    const lue = { accordeLe: accord.accordeLe, gardes: bilans.length };
    if (!accordEnCours(accords, 'recuperation')) return { ...lue, lecture: null };
    const passes = bilans.filter(({ date }) => date <= aujourdhui);
    return {
      ...lue,
      lecture: {
        tendance: tendanceRecuperation(passes, aujourdhui, periode),
        duJour: passes.find(({ date }) => date === aujourdhui) ?? null,
        dernier: passes.reduce<string | null>((plus, { date }) => (plus === null || date > plus ? date : plus), null),
      },
    };
  });
}
