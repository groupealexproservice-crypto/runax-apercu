/** Versions des moteurs nommés. Un changement de formule incrémente la version du moteur concerné. */
export const VERSIONS_MOTEURS = {
  intelligence: 2,
  performance: 2,
  recuperation: 2,
  adaptatif: 2,
  athlete: 2,
  course: 2,
  risque: 2,
  hub: 2,
  coach: 1,
} as const;

export type NomMoteur = keyof typeof VERSIONS_MOTEURS;
