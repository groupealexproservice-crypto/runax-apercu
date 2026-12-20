/** Formats d'affichage partagés. Fonctions pures, sans horloge. */

import { intlLocale, type Locale } from '@/lib/i18n/locales';

const nombresKm: Readonly<Record<Locale, Intl.NumberFormat>> = {
  fr: new Intl.NumberFormat(intlLocale.fr, { maximumFractionDigits: 2 }),
  en: new Intl.NumberFormat(intlLocale.en, { maximumFractionDigits: 2 }),
};
const nombreEntier = new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 0 });

/** Distance en mètres affichée en kilomètres, à la manière de la langue de la page : « 10,2 », « 10.2 ». */
export function formaterKm(distanceM: number, langue: Locale = 'fr'): string {
  return nombresKm[langue].format(distanceM / 1000);
}

export function formaterEntier(valeur: number): string {
  return nombreEntier.format(valeur);
}
