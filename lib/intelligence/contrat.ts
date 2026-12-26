/**
 * Contrat des huit moteurs nommés de la section 10.
 * Chaque moteur a un identifiant, une version et un état. Aucun n’est déclaré terminé.
 */

export const IDS_MOTEURS = [
  'intelligence',
  'performance-score',
  'recovery-index',
  'adaptive-training',
  'digital-athlete',
  'race-predictor',
  'risk-monitor',
  'data-hub',
] as const;

export type IdMoteur = (typeof IDS_MOTEURS)[number];

export type EtatMoteur = 'non_construit' | 'incomplet' | 'insuffisant';

export interface FicheMoteur {
  id: IdMoteur;
  version: 1;
  etat: EtatMoteur;
  termine: false;
}
