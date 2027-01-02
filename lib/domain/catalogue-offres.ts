/**
 * Catalogue commercial : source unique des quatre offres.
 * Prix en cents canadiens, avant taxes. Les taxes du Québec se calculent à part (lib/domain/taxes.ts).
 * Le coaching humain reprend PRIX_ABONNEMENT_HT_CENTS, sans le redéfinir.
 */

import { calculerTaxesQuebec, type DetailTaxes } from './taxes';
import { PRIX_ABONNEMENT_HT_CENTS } from './taxes';

export const CODES_OFFRE = ['free', 'plus', 'performance', 'human-coach'] as const;
export type CodeOffre = (typeof CODES_OFFRE)[number];

export const DEVISE_OFFRES = 'CAD' as const;
export const CYCLE_OFFRES = 'mensuel' as const;

/** Prix mensuels HT confirmés par le propriétaire, en cents. */
export const PRIX_OFFRES_HT_CENTS = {
  free: 0,
  plus: 1499,
  performance: 2999,
  'human-coach': PRIX_ABONNEMENT_HT_CENTS,
} as const satisfies Record<CodeOffre, number>;

export interface OffreCatalogue {
  code: CodeOffre;
  nomFr: string;
  nomEn: string;
  prixHtCents: number;
  taxesQuebec: DetailTaxes;
  cycle: typeof CYCLE_OFFRES;
  devise: typeof DEVISE_OFFRES;
  /** Offre gratuite : aucun passage par Stripe. */
  gratuite: boolean;
}

const NOMS: Record<CodeOffre, { fr: string; en: string }> = {
  free: { fr: 'FREE', en: 'FREE' },
  plus: { fr: 'PLUS', en: 'PLUS' },
  performance: { fr: 'PERFORMANCE', en: 'PERFORMANCE' },
  'human-coach': { fr: 'HUMAN COACH', en: 'HUMAN COACH' },
};

export function estCodeOffre(valeur: string): valeur is CodeOffre {
  return (CODES_OFFRE as readonly string[]).includes(valeur);
}

export function offreDuCatalogue(code: CodeOffre): OffreCatalogue {
  const prixHtCents = PRIX_OFFRES_HT_CENTS[code];
  return {
    code,
    nomFr: NOMS[code].fr,
    nomEn: NOMS[code].en,
    prixHtCents,
    taxesQuebec: calculerTaxesQuebec(prixHtCents),
    cycle: CYCLE_OFFRES,
    devise: DEVISE_OFFRES,
    gratuite: prixHtCents === 0,
  };
}

/** Les quatre offres, dans l'ordre d'affichage du comparateur. */
export function catalogueOffres(): OffreCatalogue[] {
  return CODES_OFFRE.map(offreDuCatalogue);
}

/** Rang pour un changement d'offre : plus le rang est élevé, plus l'offre est complète. */
export function rangOffre(code: CodeOffre): number {
  return CODES_OFFRE.indexOf(code);
}
