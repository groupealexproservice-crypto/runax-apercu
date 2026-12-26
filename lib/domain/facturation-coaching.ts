/**
 * Brouillon de facture du coaching humain. Aucun appel réseau, aucun encaissement.
 * Les taxes hors Québec ne sont pas calculées. Une facture n’est jamais émise tant que les paiements sont fermés.
 */

import { offreCoaching } from './offre-coaching';
import { calculerTaxesQuebec, PRIX_ABONNEMENT_HT_CENTS } from './taxes';

type Env = Record<string, string | undefined>;

export interface BrouillonFactureCoaching {
  numero: null;
  statut: 'non-emise';
  cycle: 'mensuel';
  devise: 'CAD';
  province: 'QC';
  htCents: number;
  tpsCents: number;
  tvqCents: number;
  ttcCents: number;
  encaisse: false;
  raison: 'paiements-fermes' | 'canaux-ouverts-sans-accord';
}

export function brouillonFactureCoaching(env: Env = {}): BrouillonFactureCoaching {
  const offre = offreCoaching(env);
  const taxes = calculerTaxesQuebec(PRIX_ABONNEMENT_HT_CENTS);
  return {
    numero: null,
    statut: 'non-emise',
    cycle: 'mensuel',
    devise: 'CAD',
    province: 'QC',
    htCents: taxes.htCents,
    tpsCents: taxes.tpsCents,
    tvqCents: taxes.tvqCents,
    ttcCents: taxes.ttcCents,
    encaisse: false,
    raison: offre.encaissementPossible ? 'canaux-ouverts-sans-accord' : 'paiements-fermes',
  };
}
