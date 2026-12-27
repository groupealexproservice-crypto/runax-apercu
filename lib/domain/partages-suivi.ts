/**
 * Ce qu'une athlète peut montrer à son coach de ce qui date d'avant leur suivi (décision du fondateur du 27 décembre
 * 2026) : rien par défaut, une catégorie à la fois, et chaque choix se retire. Le sommeil est une donnée de santé : il
 * suit aussi l'accord « recuperation ».
 */
export const CATEGORIES_PARTAGE = ['journal', 'plans', 'tests', 'objectif', 'sommeil'] as const;
export type CategoriePartage = (typeof CATEGORIES_PARTAGE)[number];

export function estCategoriePartage(valeur: string): valeur is CategoriePartage {
  return (CATEGORIES_PARTAGE as readonly string[]).includes(valeur);
}
