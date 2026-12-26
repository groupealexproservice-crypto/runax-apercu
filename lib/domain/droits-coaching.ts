/**
 * Cycle d’abonnement et droits du coaching humain. Aucun appel réseau.
 * Tant que les paiements sont fermés, aucun droit payant n’est exigé et rien n’est encaissé.
 * La relation coach-athlète reste celle de lib/domain/coaching.ts : proposition, accord, suivi, fin.
 */

import { affectationOuverte, programmeVisible, type StatutAffectation, type StatutProgramme } from './coaching';
import { offreCoaching } from './offre-coaching';
import { STATUTS_ABONNEMENT, type StatutAbonnement } from './paiement';
import { PRIX_ABONNEMENT_HT_CENTS } from './taxes';

type Env = Record<string, string | undefined>;

export const CYCLE_ABONNEMENT = ['aucun', 'en-cours', 'a-jour', 'impaye', 'resilie'] as const;
export type CycleAbonnement = (typeof CYCLE_ABONNEMENT)[number];

export interface DroitsCoaching {
  prixHtCents: number;
  paiementsOuverts: boolean;
  cycle: CycleAbonnement;
  suiviAutorise: boolean;
  programmesVisibles: boolean;
  peutTerminerSuivi: boolean;
  encaissement: false;
}

export function cycleDepuisStatut(statut: StatutAbonnement | null | undefined): CycleAbonnement {
  switch (statut) {
    case 'incomplet':
      return 'en-cours';
    case 'actif':
      return 'a-jour';
    case 'impaye':
      return 'impaye';
    case 'resilie':
      return 'resilie';
    default:
      return 'aucun';
  }
}

export function statutAbonnementConnu(valeur: string): valeur is StatutAbonnement {
  return (STATUTS_ABONNEMENT as readonly string[]).includes(valeur);
}

/**
 * Droits de suivi. Paiements fermés : le suivi d’aperçu reste possible sans abonnement.
 * Paiements ouverts : seul un cycle à jour ouvre le suivi. Les programmes restent liés à l’affectation active.
 */
export function droitsCoaching(entree: {
  env?: Env;
  statutAbonnement?: StatutAbonnement | null;
  affectation?: { statut: StatutAffectation } | null;
  programme?: { statut: StatutProgramme } | null;
}): DroitsCoaching {
  const offre = offreCoaching(entree.env ?? {});
  const cycle = cycleDepuisStatut(entree.statutAbonnement);
  const suiviAutorise = offre.encaissementPossible ? cycle === 'a-jour' : true;
  const affectation = entree.affectation ?? null;
  return {
    prixHtCents: PRIX_ABONNEMENT_HT_CENTS,
    paiementsOuverts: offre.encaissementPossible,
    cycle,
    suiviAutorise,
    programmesVisibles:
      suiviAutorise && entree.programme !== undefined && entree.programme !== null
        ? programmeVisible(entree.programme, affectation)
        : false,
    peutTerminerSuivi: affectation !== null && affectationOuverte(affectation.statut),
    encaissement: false,
  };
}
