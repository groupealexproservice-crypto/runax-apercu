/**
 * Versions des moteurs nommés. Une version monte dès que, pour les mêmes entrées, un nombre, un état, un code ou une
 * confiance rendus changent. Un champ ajouté ou une phrase corrigée ne la fait pas monter.
 */
export const VERSIONS_MOTEURS = {
  intelligence: 7,
  performance: 5,
  recuperation: 6,
  adaptatif: 4,
  athlete: 6,
  course: 6,
  risque: 3,
  hub: 5,
  coach: 1,
} as const;

export type NomMoteur = keyof typeof VERSIONS_MOTEURS;
