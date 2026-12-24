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

const LIEUX: Readonly<Record<string, string>> = { 'America/Montreal': 'Montréal', 'America/Toronto': 'Toronto' };

/** Lieu qui donne son nom au fuseau : « Montréal », « New York ». */
export function nomDuFuseau(fuseau: string): string {
  return LIEUX[fuseau] ?? (fuseau.split('/').at(-1) ?? fuseau).replaceAll('_', ' ');
}

/** Fuseau de l'appareil qui affiche la page ; Montréal si le navigateur ne le donne pas. */
export function fuseauDeLAppareil(): string {
  const fuseau = new Intl.DateTimeFormat().resolvedOptions().timeZone;
  return typeof fuseau === 'string' && estFuseau(fuseau) ? fuseau : 'America/Montreal';
}
