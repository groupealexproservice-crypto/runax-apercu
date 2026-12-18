/**
 * Calcul des taxes de vente, en cents, sans flottants cumulés.
 * Chaque taxe est arrondie au cent le plus proche (demi vers le haut), puis additionnée.
 * Taux à faire valider par un comptable avant toute facturation réelle.
 */

export interface Taxe {
  /** Code court affiché : TPS, TVQ, TVH… */
  readonly code: string;
  /** Taux en millièmes de pour cent (5 % = 5000, 9,975 % = 9975) pour rester exact. */
  readonly tauxMillipourcent: number;
}

export type Region = 'CA-QC';

/** Seule la région confirmée est déclarée. Ajouter une province = ajouter une entrée. */
export const regles: Readonly<Record<Region, readonly Taxe[]>> = {
  'CA-QC': [
    { code: 'TPS', tauxMillipourcent: 5000 },
    { code: 'TVQ', tauxMillipourcent: 9975 },
  ],
};

export interface LigneTaxe {
  readonly code: string;
  readonly tauxMillipourcent: number;
  readonly montantCents: number;
}

export interface Detail {
  readonly htCents: number;
  readonly lignes: readonly LigneTaxe[];
  readonly taxesCents: number;
  readonly ttcCents: number;
}

/** Arrondi demi vers le haut d'une fraction entière positive. */
function arrondir(numerateur: number, denominateur: number): number {
  return Math.floor((2 * numerateur + denominateur) / (2 * denominateur));
}

export function calculerTaxes(htCents: number, region: Region): Detail {
  if (!Number.isInteger(htCents) || htCents < 0) {
    throw new RangeError('Le montant hors taxes doit être un entier positif de cents.');
  }
  const lignes = regles[region].map((taxe) => ({
    code: taxe.code,
    tauxMillipourcent: taxe.tauxMillipourcent,
    // montant × taux / 100 000 (millièmes de pour cent)
    montantCents: arrondir(htCents * taxe.tauxMillipourcent, 100_000),
  }));
  const taxesCents = lignes.reduce((somme, l) => somme + l.montantCents, 0);
  return { htCents, lignes, taxesCents, ttcCents: htCents + taxesCents };
}
