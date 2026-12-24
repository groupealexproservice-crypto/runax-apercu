/** Nouveaux essais d'un travail qui a échoué : les mêmes délais pour les courriels et les messages d'un connecteur. */

const MINUTE = 60_000;

/** Nombre d'essais avant l'abandon, et délai avant chaque nouvel essai. */
export const ESSAIS_MAX = 5;
export const DELAIS_ESSAIS_MS: readonly number[] = [1, 5, 15, 60].map((minutes) => minutes * MINUTE);

/** Attente après ce nombre d'essais manqués ; null quand il n'y en a plus. */
export function delaiAvantEssai(essais: number): number | null {
  return essais >= ESSAIS_MAX ? null : (DELAIS_ESSAIS_MS[essais - 1] ?? DELAIS_ESSAIS_MS.at(-1) ?? null);
}
