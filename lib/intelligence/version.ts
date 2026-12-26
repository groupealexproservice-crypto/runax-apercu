/** Versions des moteurs nommés. Un changement de formule incrémente la version du moteur concerné. */
export const VERSIONS_MOTEURS = {
  intelligence: 1,
  performance: 1,
  recuperation: 1,
  adaptatif: 1,
  athlete: 1,
  course: 1,
  risque: 1,
  hub: 1,
  coach: 1,
} as const;

export type NomMoteur = keyof typeof VERSIONS_MOTEURS;
