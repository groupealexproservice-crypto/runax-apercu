/**
 * Outils de validation communs. Fonctions pures : aucune lecture de l'horloge, aucun effet de bord.
 * Toute saisie est revalidée côté serveur ; la validation du navigateur n'est qu'une aide.
 */

import { intlLocale, type Locale } from '@/lib/i18n/locales';

export interface ErreurChamp {
  champ: string;
  message: string;
}

export type Resultat<T> = { ok: true; valeur: T } | { ok: false; erreurs: ErreurChamp[] };

export function reussi<T>(valeur: T): Resultat<T> {
  return { ok: true, valeur };
}

export function echec<T>(erreurs: ErreurChamp[]): Resultat<T> {
  return { ok: false, erreurs };
}

/**
 * Retire les caractères de contrôle et les espaces de début et de fin.
 * En mode multiligne, les retours à la ligne sont conservés (les autres contrôles sont retirés).
 */
export function nettoyerTexte(brut: string, multiligne = false): string {
  const normalise = brut.split('\r\n').join('\n').split('\r').join('\n');
  let sortie = '';
  for (const caractere of normalise) {
    const code = caractere.codePointAt(0) ?? 0;
    if (caractere === '\n' && multiligne) {
      sortie += caractere;
    } else if (code >= 32 && code !== 127) {
      sortie += caractere;
    }
  }
  return sortie.trim();
}

/** Vrai pour une date « AAAA-MM-JJ » qui existe réellement (pas de 30 février). */
export function estDateIso(texte: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texte)) return false;
  const date = new Date(`${texte}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === texte;
}

/** Ajoute des jours à une date « AAAA-MM-JJ » (calcul en UTC, sans heure locale). */
export function ajouterJoursIso(date: string, jours: number): string {
  const calcul = new Date(`${date}T00:00:00Z`);
  calcul.setUTCDate(calcul.getUTCDate() + jours);
  return calcul.toISOString().slice(0, 10);
}

/** Date du jour au fuseau de Montréal, « AAAA-MM-JJ ». L'horloge est passée en argument. */
export function dateDuJour(maintenant: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Montreal',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(maintenant);
}

/**
 * Date du calendrier (« AAAA-MM-JJ », sans heure) lisible dans la langue de la page : « 12 décembre 2026 »,
 * « December 12, 2026 ». Le jour d'un instant (date et heure) s'écrit avec `formaterJour`.
 */
export function formaterDateLongue(date: string, langue: Locale = 'fr'): string {
  if (!estDateIso(date)) return date;
  const format = new Intl.DateTimeFormat(intlLocale[langue], { dateStyle: 'long', timeZone: 'UTC' });
  return premierDuMois(format.format(new Date(`${date}T00:00:00Z`)), langue);
}

/** En français, le premier jour d'un mois s'écrit « 1er mars » ; Intl donne « 1 mars ». */
export function premierDuMois(date: string, langue: Locale): string {
  return langue === 'fr' ? date.replace(/(?<!\d)1(?= \p{L})/u, '1er') : date;
}

/**
 * Les deux bornes d'une période, sans redire le mois ni l'année qu'elles partagent : « 7 » et « 13 décembre 2026 » dans
 * « Du 7 au 13 décembre 2026 », « December 7 » et « 13, 2026 » dans « From December 7 to 13, 2026 ».
 */
export function bornesSansRedite(debut: string, fin: string, langue: Locale): { debut: string; fin: string } {
  const entieres = { debut: formaterDateLongue(debut, langue), fin: formaterDateLongue(fin, langue) };
  if (!estDateIso(debut) || !estDateIso(fin) || debut.slice(0, 4) !== fin.slice(0, 4)) return entieres;
  const format = new Intl.DateTimeFormat(intlLocale[langue], { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const jourEtMois = premierDuMois(format.format(new Date(`${debut}T00:00:00Z`)), langue);
  if (debut.slice(0, 7) !== fin.slice(0, 7)) return { ...entieres, debut: jourEtMois };
  // En français, le mois est après le jour : il quitte la première borne. En anglais, il est avant : il quitte la seconde.
  return langue === 'fr'
    ? { ...entieres, debut: jourEtMois.split(' ')[0] ?? jourEtMois }
    : { debut: jourEtMois, fin: `${Number(fin.slice(8))}, ${fin.slice(0, 4)}` };
}

/** Jour en bref, pour le repère d'un axe : « 2 oct. », « Oct 2 » ; avec l'année si elle est utile. */
export function formaterJourBref(date: string, langue: Locale, avecAnnee = false): string {
  const annee = avecAnnee ? ({ year: 'numeric' } as const) : {};
  const format = new Intl.DateTimeFormat(intlLocale[langue], {
    day: 'numeric',
    month: 'short',
    ...annee,
    timeZone: 'UTC',
  });
  return estDateIso(date) ? premierDuMois(format.format(new Date(`${date}T00:00:00Z`)), langue) : date;
}

/** Période en bref, pour une tête de colonne : « 26 oct. – 22 nov. 2026 », « Oct 26–Nov 22, 2026 ». */
export function formaterPeriodeBreve(debut: string, fin: string, langue: Locale): string {
  if (!estDateIso(debut) || !estDateIso(fin)) return `${debut} – ${fin}`;
  const format = new Intl.DateTimeFormat(intlLocale[langue], {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return format.formatRange(new Date(`${debut}T00:00:00Z`), new Date(`${fin}T00:00:00Z`));
}

/**
 * Jour d'un instant (ISO 8601), à l'heure de Montréal, dans la langue de la page : « 21 décembre 2026 »,
 * « December 21, 2026 ». Les instants sont gardés en UTC : le soir, à Montréal, leurs dix premiers caractères donnent
 * déjà le lendemain. La langue n'a pas de valeur par défaut : un appel qui l'oublie ne compile pas.
 */
export function formaterJour(instant: string, langue: Locale): string {
  // Une date sans heure est déjà un jour ; lue comme un instant (minuit UTC), elle reculerait d'un jour.
  if (estDateIso(instant)) return formaterDateLongue(instant, langue);
  const date = new Date(instant);
  if (Number.isNaN(date.getTime())) return instant;
  const format = new Intl.DateTimeFormat(intlLocale[langue], { dateStyle: 'long', timeZone: 'America/Montreal' });
  return premierDuMois(format.format(date), langue);
}

/**
 * Instant (ISO 8601) lisible dans la langue de la page, à l'heure de Montréal : « 21 décembre 2026 à 08 h 31 »,
 * « December 21, 2026 at 8:31 a.m. ». En français, l'heure ne se coupe jamais en fin de ligne (espaces insécables). La
 * langue n'a pas de valeur par défaut : un appel qui l'oublie ne compile pas.
 */
export function formaterDateHeure(instant: string, langue: Locale): string {
  const date = new Date(instant);
  if (Number.isNaN(date.getTime())) return instant;
  const format = new Intl.DateTimeFormat(intlLocale[langue], {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'America/Montreal',
  });
  return premierDuMois(format.format(date).replace(' h ', '\u00a0h\u00a0'), langue);
}
