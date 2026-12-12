/** Description du site, reprise dans les métadonnées et dans les données structurées. */
export const DESCRIPTION_SITE =
  "Cours écrits, outils de calcul, plans d'exemple et repères santé pour la course à pied : piste, route et trail. Né à Montréal, en français d'abord.";

/**
 * Chemins hors indexation : outils et formulaires, espace personnel, administration, profils et sorties
 * des membres. Partagé par robots.txt et le plan du site pour rester cohérent.
 */
export const CHEMINS_HORS_INDEX = [
  '/outils/import',
  '/contact',
  '/mon-espace',
  '/compte',
  '/administration',
  '/communaute/sorties',
  '/communaute/membres',
] as const;

export function estHorsIndex(chemin: string): boolean {
  return CHEMINS_HORS_INDEX.some((prefixe) => chemin === prefixe || chemin.startsWith(`${prefixe}/`));
}
