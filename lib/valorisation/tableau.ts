/**
 * Tableau de bord interne de valorisation.
 * Les sept lectures restent distinctes. Une estimation interne n'est pas une valeur de marché.
 */

import { ACTIFS, METHODE_ESTIMATION, VALEUR_CIBLE_CAD, coutReconstruction, type ActifValorisation } from './registre';

export interface TableauValorisation {
  valeurCibleCad: number;
  coutRemplacementCad: number;
  methode: string;
  actifsConstruits: number;
  actifsJuridiquementSecurises: number;
  actifsTechniquementValides: number;
  revenusVerifiesCad: number;
  evaluationIndependante: 'non-realisee';
  mention: string;
  actifs: readonly ActifValorisation[];
}

export function identifiantsUniques(actifs: readonly { id: string }[] = ACTIFS): boolean {
  return new Set(actifs.map((a) => a.id)).size === actifs.length;
}

export function tableauValorisation(): TableauValorisation {
  if (!identifiantsUniques()) {
    throw new Error('Registre invalide : un identifiant d’actif est répété.');
  }
  const construits = ACTIFS.filter((a) => a.construit);
  return {
    valeurCibleCad: VALEUR_CIBLE_CAD,
    coutRemplacementCad: construits.reduce((total, actif) => total + coutReconstruction(actif), 0),
    methode: METHODE_ESTIMATION,
    actifsConstruits: construits.length,
    actifsJuridiquementSecurises: ACTIFS.filter((a) => a.juridiquementSecurise).length,
    actifsTechniquementValides: ACTIFS.filter((a) => a.techniquementValide).length,
    revenusVerifiesCad: 0,
    evaluationIndependante: 'non-realisee',
    mention:
      'La valeur cible est un objectif stratégique. Le coût de remplacement est une estimation interne. Aucune de ces lectures n’est une valeur de marché acquise.',
    actifs: ACTIFS,
  };
}
