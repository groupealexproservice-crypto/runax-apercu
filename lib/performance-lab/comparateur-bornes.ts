/** Bornes des conditions et des comparaisons : les mêmes pour le formulaire, la validation et la base. */
export const VENTS = ['nul', 'modere', 'fort'] as const;
export type Vent = (typeof VENTS)[number];
export const TEMPERATURE_MIN = -40;
export const TEMPERATURE_MAX = 50;
export const NOTE_COMPARAISON_MAX = 300;
/** Comparaisons gardées par personne. */
export const COMPARAISONS_MAX = 200;
