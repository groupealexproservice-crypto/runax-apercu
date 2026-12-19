/** Formats d'affichage partagés. Fonctions pures, sans horloge. */

const nombreKm = new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 2 });
const nombreEntier = new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 0 });

/** Distance en mètres affichée en kilomètres : « 10,2 ». */
export function formaterKm(distanceM: number): string {
  return nombreKm.format(distanceM / 1000);
}

export function formaterEntier(valeur: number): string {
  return nombreEntier.format(valeur);
}
