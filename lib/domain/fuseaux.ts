/**
 * Fuseaux horaires IANA : le jour d'un instant dans un fuseau, et le premier instant d'un jour. Les instants sont gardés
 * en UTC ; un challenge collectif compte ses jours dans son propre fuseau. Fonctions pures, sans horloge.
 */

import { intlLocale, type Locale } from '@/lib/i18n/locales';

const formats = new Map<string, Intl.DateTimeFormat>();

function format(fuseau: string): Intl.DateTimeFormat {
  let existant = formats.get(fuseau);
  if (existant === undefined) {
    existant = new Intl.DateTimeFormat('en-CA', {
      timeZone: fuseau,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    formats.set(fuseau, existant);
  }
  return existant;
}

/** Vrai pour un nom de fuseau IANA connu du serveur (« America/Montreal »), pas pour un décalage (« +05:00 »). */
export function estFuseau(valeur: string): boolean {
  if (!/^[A-Za-z_]+(?:\/[A-Za-z0-9_+-]+){0,2}$/.test(valeur) || valeur.length > 64) return false;
  try {
    format(valeur);
    return true;
  } catch {
    return false;
  }
}

/** Jour civil (« AAAA-MM-JJ ») d'un instant, à l'heure de ce fuseau. */
export function jourDans(instant: string | Date, fuseau: string): string {
  return format(fuseau).format(typeof instant === 'string' ? new Date(instant) : instant);
}

/** Heure d'un instant dans ce fuseau : « 08 h 31 », « 8:31 a.m. ». En français, elle ne se coupe pas en fin de ligne. */
export function heureDans(instant: string, fuseau: string, langue: Locale): string {
  const heure = new Intl.DateTimeFormat(intlLocale[langue], { timeStyle: 'short', timeZone: fuseau });
  return heure.format(new Date(instant)).replace(' h ', '\u00a0h\u00a0');
}

const QUINZE_HEURES = 15 * 60 * 60 * 1000;

/**
 * Premier instant (ISO 8601, UTC) d'un jour civil dans ce fuseau. Recherche par moitiés autour de minuit UTC : juste aussi
 * les jours de changement d'heure, et ceux qui commencent à une heure du matin.
 */
export function debutDuJour(jour: string, fuseau: string): string {
  const minuitUtc = Date.parse(`${jour}T00:00:00.000Z`);
  let avant = minuitUtc - QUINZE_HEURES;
  let apres = minuitUtc + QUINZE_HEURES;
  while (apres - avant > 1) {
    const milieu = Math.floor((avant + apres) / 2);
    if (jourDans(new Date(milieu), fuseau) >= jour) apres = milieu;
    else avant = milieu;
  }
  return new Date(apres).toISOString();
}

const JOUR_MS = 24 * 60 * 60 * 1000;
const horloges = new Map<string, Intl.DateTimeFormat>();

/** Écart, en millisecondes, entre l'heure lue dans ce fuseau et l'heure UTC, à cet instant. */
function decalage(instantMs: number, fuseau: string): number {
  let horloge = horloges.get(fuseau);
  if (horloge === undefined) {
    horloge = new Intl.DateTimeFormat('en-CA', {
      timeZone: fuseau,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    horloges.set(fuseau, horloge);
  }
  const lu = Object.fromEntries(horloge.formatToParts(new Date(instantMs)).map(({ type, value }) => [type, value]));
  return Date.parse(`${lu.year}-${lu.month}-${lu.day}T${lu.hour}:${lu.minute}:${lu.second}.000Z`) - instantMs;
}

/**
 * Instant (ISO 8601, UTC) d'une heure lue à l'horloge de ce fuseau : « 2027-01-10 », « 09:00 ». Une heure que le passage à
 * l'heure d'été fait sauter donne la suivante (2 h 30 devient 3 h 30) ; une heure qui revient deux fois, la première.
 */
export function instantDe(jour: string, heure: string, fuseau: string): string {
  const ecrit = Date.parse(`${jour}T${heure}:00.000Z`);
  const laVeille = ecrit - decalage(ecrit - JOUR_MS, fuseau);
  const leLendemain = ecrit - decalage(ecrit + JOUR_MS, fuseau);
  const justes = [laVeille, leLendemain].filter((instant) => instant + decalage(instant, fuseau) === ecrit);
  return new Date(justes.length > 0 ? Math.min(...justes) : laVeille).toISOString();
}

/** Lieux dont le nom ne se lit pas dans l'identifiant du fuseau, ou change avec la langue. */
const LIEUX: Readonly<Record<string, Readonly<Record<Locale, string>>>> = {
  'America/Montreal': { fr: 'Montréal', en: 'Montréal' },
  'America/St_Johns': { fr: 'Saint-Jean (Terre-Neuve)', en: 'St. John’s' },
  'Europe/Brussels': { fr: 'Bruxelles', en: 'Brussels' },
  'Europe/London': { fr: 'Londres', en: 'London' },
  'Africa/Algiers': { fr: 'Alger', en: 'Algiers' },
};

/** Lieu qui donne son nom au fuseau : « Montréal », « New York », « Londres » ou « London ». */
export function nomDuFuseau(fuseau: string, langue: Locale): string {
  return LIEUX[fuseau]?.[langue] ?? (fuseau.split('/').at(-1) ?? fuseau).replaceAll('_', ' ');
}

/** Fuseaux proposés dans un formulaire, d'ouest en est : le Canada, les États-Unis, l'Europe et l'Afrique francophones. */
export const FUSEAUX_PROPOSES: readonly string[] = [
  'America/Vancouver',
  'America/Los_Angeles',
  'America/Edmonton',
  'America/Winnipeg',
  'America/Chicago',
  'America/Montreal',
  'America/Toronto',
  'America/New_York',
  'America/Halifax',
  'America/St_Johns',
  'Africa/Dakar',
  'Africa/Abidjan',
  'Africa/Casablanca',
  'Africa/Algiers',
  'Africa/Tunis',
  'Europe/London',
  'Europe/Paris',
  'Europe/Brussels',
  'Europe/Luxembourg',
  'Europe/Zurich',
];

/** Fuseau de l'appareil qui affiche la page ; Montréal si le navigateur ne le donne pas. */
export function fuseauDeLAppareil(): string {
  const fuseau = new Intl.DateTimeFormat().resolvedOptions().timeZone;
  return typeof fuseau === 'string' && estFuseau(fuseau) ? fuseau : 'America/Montreal';
}
