/** Versions des moteurs nommés. Un changement de formule incrémente la version du moteur concerné. */
export const VERSIONS_MOTEURS = {
  intelligence: 5,
  performance: 5,
  recuperation: 5,
  adaptatif: 4,
  athlete: 4,
  course: 3,
  risque: 3,
  hub: 4,
  coach: 1,
} as const;

export type NomMoteur = keyof typeof VERSIONS_MOTEURS;
