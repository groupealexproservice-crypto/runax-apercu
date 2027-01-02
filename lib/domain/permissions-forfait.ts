/**
 * Droits fonctionnels par forfait. La matrice est la seule source : une page ou une action
 * demande un droit, le serveur décide. Aucun appel réseau.
 *
 * Tant que les paiements sont fermés, les fonctions déjà ouvertes dans l'aperçu restent
 * accessibles : aucun droit payant n'est exigé, et rien n'est encaissé. Dès que les paiements
 * sont ouverts, seul le forfait actif (statut « actif ») accorde les droits de sa colonne.
 */

import type { CodeOffre } from './catalogue-offres';
import { paiementPret } from './paiement';
import type { StatutAbonnement } from './paiement';

type Env = Record<string, string | undefined>;

export const DROITS_FORFAIT = [
  'journal',
  'plans-base',
  'communaute',
  'academie',
  'analyse-avancee',
  'nutrition-suivi',
  'performance-lab',
  'plans-adaptatifs',
  'prediction-course',
  'coaching-humain',
] as const;
export type DroitForfait = (typeof DROITS_FORFAIT)[number];

const MATRICE: Record<CodeOffre, readonly DroitForfait[]> = {
  free: ['journal', 'plans-base', 'communaute', 'academie'],
  plus: ['journal', 'plans-base', 'communaute', 'academie', 'analyse-avancee', 'nutrition-suivi'],
  performance: [
    'journal',
    'plans-base',
    'communaute',
    'academie',
    'analyse-avancee',
    'nutrition-suivi',
    'performance-lab',
    'plans-adaptatifs',
    'prediction-course',
  ],
  'human-coach': [
    'journal',
    'plans-base',
    'communaute',
    'academie',
    'analyse-avancee',
    'nutrition-suivi',
    'performance-lab',
    'plans-adaptatifs',
    'prediction-course',
    'coaching-humain',
  ],
};

export function droitsDuForfait(code: CodeOffre): readonly DroitForfait[] {
  return MATRICE[code];
}

export function forfaitAccorde(code: CodeOffre, droit: DroitForfait): boolean {
  return MATRICE[code].includes(droit);
}

/**
 * Forfait effectif : sans abonnement actif, le compte est sur FREE.
 * Un paiement incomplet ou refusé ne donne pas les droits payants.
 */
export function forfaitEffectif(entree: { statut?: StatutAbonnement | null; forfait?: CodeOffre | null }): CodeOffre {
  if (entree.statut !== 'actif') return 'free';
  return entree.forfait ?? 'human-coach';
}

export interface DecisionDroit {
  autorise: boolean;
  forfait: CodeOffre;
  droit: DroitForfait;
  /** Vrai quand l'aperçu n'exige pas encore de forfait payant. */
  paiementsFermes: boolean;
}

/**
 * Décision serveur. Paiements fermés : les droits déjà offerts dans l'aperçu restent ouverts.
 * Paiements ouverts : la matrice s'applique au forfait effectif.
 */
export function decisionDroit(entree: {
  env?: Env;
  statut?: StatutAbonnement | null;
  forfait?: CodeOffre | null;
  droit: DroitForfait;
}): DecisionDroit {
  const paiementsFermes = !paiementPret(entree.env ?? {});
  const forfait = forfaitEffectif(entree);
  if (paiementsFermes) {
    return { autorise: true, forfait, droit: entree.droit, paiementsFermes: true };
  }
  return {
    autorise: forfaitAccorde(forfait, entree.droit),
    forfait,
    droit: entree.droit,
    paiementsFermes: false,
  };
}
