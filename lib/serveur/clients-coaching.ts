/**
 * Registre fermé des clients du coaching. Pseudo, cycle et suivi seulement.
 * Aucun courriel, aucun identifiant Stripe, aucun encaissement.
 */

import type { Vue } from '@/lib/domain/communaute';
import { cycleDepuisStatut, type CycleAbonnement } from '@/lib/domain/droits-coaching';
import { brouillonFactureCoaching } from '@/lib/domain/facturation-coaching';
import type { StatutAbonnement } from '@/lib/domain/paiement';
import { exigerEquipe } from './acces-equipe';
import { stockageDe, type OptionsStockage } from './depots';

export type SuiviClient = 'aucun' | 'propose' | 'actif' | 'termine';

export interface ClientCoaching {
  usagerId: string;
  pseudo: string;
  cycle: CycleAbonnement;
  suivi: SuiviClient;
  facture: 'non-emise';
  encaisse: false;
}

function suiviDepuisAffectations(statuts: readonly string[]): SuiviClient {
  if (statuts.includes('active')) return 'actif';
  if (statuts.includes('proposee')) return 'propose';
  if (statuts.includes('terminee') || statuts.includes('refusee')) return 'termine';
  return 'aucun';
}

export async function clientsCoachingPourEquipe(vue: Vue, options?: OptionsStockage): Promise<ClientCoaching[]> {
  exigerEquipe(vue);
  const facture = brouillonFactureCoaching(process.env);
  return stockageDe(options).lire(async (d) => {
    const ids = await d.usagers.identifiants();
    const usagers = await d.usagers.parIds(ids);
    const abonnements = await d.abonnements.lister();
    const affectations = await d.affectations.toutes();
    const statutDe = new Map(abonnements.map((a) => [a.usagerId, a.statut]));
    const suivisDe = new Map<string, string[]>();
    for (const affectation of affectations) {
      const liste = suivisDe.get(affectation.athleteId) ?? [];
      liste.push(affectation.statut);
      suivisDe.set(affectation.athleteId, liste);
    }
    return usagers
      .map((usager) => {
        const statut = (statutDe.get(usager.id) ?? 'aucun') as StatutAbonnement;
        return {
          usagerId: usager.id,
          pseudo: usager.pseudo,
          cycle: cycleDepuisStatut(statut),
          suivi: suiviDepuisAffectations(suivisDe.get(usager.id) ?? []),
          facture: facture.statut,
          encaisse: facture.encaisse,
        };
      })
      .sort((a, b) => a.pseudo.localeCompare(b.pseudo, 'fr'));
  });
}
