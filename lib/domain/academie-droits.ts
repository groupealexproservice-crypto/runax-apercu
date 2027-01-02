/**
 * Droits d’accès de l’Académie selon le forfait. GROK-06 branchera le forfait réel du compte.
 * Contrat : docs/academie-droits-grok-06.md. Tant que ce branchement n’existe pas, le forfait lu est « free ».
 */

export const FORFAITS_ACADEMIE = ['free', 'plus', 'performance', 'human-coach'] as const;
export type ForfaitAcademie = (typeof FORFAITS_ACADEMIE)[number];

const RANG: Record<ForfaitAcademie, number> = {
  free: 0,
  plus: 1,
  performance: 2,
  'human-coach': 3,
};

export function estForfaitAcademie(valeur: unknown): valeur is ForfaitAcademie {
  return typeof valeur === 'string' && (FORFAITS_ACADEMIE as readonly string[]).includes(valeur);
}

/** Vrai si le forfait actuel ouvre le contenu réservé au forfait minimum. */
export function forfaitCouvre(actuel: ForfaitAcademie, minimum: ForfaitAcademie): boolean {
  return RANG[actuel] >= RANG[minimum];
}

/**
 * Forfait utilisé par l’Académie. GROK-06 remplacera ce corps par la lecture de l’abonnement.
 * `RUNAX_ACADEMIE_FORFAIT` n’est lu que pour les essais : une valeur inconnue est ignorée.
 */
export function forfaitAcademieCourant(
  _usagerId: string | null,
  env: Record<string, string | undefined> = process.env,
): ForfaitAcademie {
  const essai = env.RUNAX_ACADEMIE_FORFAIT;
  return estForfaitAcademie(essai) ? essai : 'free';
}

export function libelleForfait(forfait: ForfaitAcademie, _langue: 'fr' | 'en'): string {
  const noms = {
    free: 'FREE',
    plus: 'PLUS',
    performance: 'PERFORMANCE',
    'human-coach': 'HUMAN COACH',
  } as const;
  return noms[forfait];
}
