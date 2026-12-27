/**
 * Reprise sans preuve des retraits (SEC-P0-B) : dans la copie restaurée, tout accord qui a pu être retiré depuis la
 * sauvegarde est retiré. Rien n'a besoin de se souvenir des retraits, puisque rien ne revient ouvert.
 *
 * - Accords « sante » et « recuperation » : retirés par le même geste que celui de la personne, effacement compris.
 *   Elle les redonne si elle le veut ; ses anciennes données de santé restent dans la sauvegarde, pas dans la copie.
 * - Suivis et propositions : terminés, partages fermés. L'équipe propose de nouveau, l'athlète accepte de nouveau.
 *
 * Les comptes supprimés depuis la sauvegarde ne se devinent pas ainsi : ils gardent leur commande (suppressions.ts).
 * Cette étape ne lève jamais la quarantaine.
 */
import { terminerSuiviDans } from '../coaching';
import { retirerConsentementDans } from '../consentements';
import type { Stockage } from '../depots';
import { affectationOuverte } from '@/lib/domain/coaching';

const ACCORDS_FERMES = ['sante', 'recuperation'] as const;

export interface BilanFermeture {
  comptes: number;
  /** Accords encore ouverts dans la copie, retirés (ou qui le seraient, en essai). */
  accords: number;
  /** Suivis et propositions encore ouverts, terminés (ou qui le seraient, en essai). */
  suivis: number;
}

/** Une transaction par compte : interrompue, la commande se relance et reprend. En essai, rien n'est écrit. */
export async function fermerAcces(
  stockage: Stockage,
  options: { essai?: boolean; maintenant?: Date } = {},
): Promise<BilanFermeture> {
  const maintenant = options.maintenant ?? new Date();
  const comptes = await stockage.lire((d) => d.usagers.identifiants());
  const bilan: BilanFermeture = { comptes: comptes.length, accords: 0, suivis: 0 };
  for (const compte of comptes) {
    const fermer = options.essai ? stockage.lire.bind(stockage) : stockage.transaction.bind(stockage);
    const [accords, suivis] = await fermer(async (d): Promise<[number, number]> => {
      // Le suivi avant le compte : même ordre de verrous que sa fin demandée par l'athlète.
      const ouverts = (await d.affectations.deAthlete(compte)).filter((a) => affectationOuverte(a.statut));
      const donnes = (await d.consentements.de(compte)).filter((c) => c.retireLe === null);
      const types = ACCORDS_FERMES.filter((type) => donnes.some((c) => c.type === type));
      if (!options.essai) {
        for (const suivi of ouverts) await terminerSuiviDans(d, compte, suivi.id, maintenant);
        // Sans accord ouvert, l'effacement est refait : il ne laisse rien d'un retrait interrompu.
        for (const type of ACCORDS_FERMES) await retirerConsentementDans(d, compte, type, maintenant);
      }
      return [types.length, ouverts.length];
    });
    bilan.accords += accords;
    bilan.suivis += suivis;
  }
  return bilan;
}
