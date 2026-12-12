/**
 * Dates civiles au format AAAA-MM-JJ, calculées en UTC pour échapper aux changements d'heure.
 * Le lundi est le premier jour de la semaine (0), le dimanche le dernier (6).
 */
export type DateIso = string;
export type Jour = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const JOUR_MS = 86_400_000;
const FORMAT = /^(\d{4})-(\d{2})-(\d{2})$/;

export const jours: readonly Jour[] = [0, 1, 2, 3, 4, 5, 6];
export const nomsJours = [
  'lundi',
  'mardi',
  'mercredi',
  'jeudi',
  'vendredi',
  'samedi',
  'dimanche',
] as const;

export function estDateIso(d: string): boolean {
  const m = FORMAT.exec(d);
  if (!m) return false;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return new Date(t).toISOString().slice(0, 10) === d;
}

export function versUtc(d: DateIso): number {
  if (!estDateIso(d)) throw new RangeError(`Date invalide : ${d}`);
  const [a, m, j] = d.split('-').map(Number) as [number, number, number];
  return Date.UTC(a, m - 1, j);
}

export const depuisUtc = (ms: number): DateIso => new Date(ms).toISOString().slice(0, 10);
export const ajouterJours = (d: DateIso, n: number): DateIso => depuisUtc(versUtc(d) + n * JOUR_MS);
export const ecartJours = (a: DateIso, b: DateIso): number =>
  Math.round((versUtc(b) - versUtc(a)) / JOUR_MS);
export const jourSemaine = (d: DateIso): Jour =>
  ((new Date(versUtc(d)).getUTCDay() + 6) % 7) as Jour;
export const lundiDe = (d: DateIso): DateIso => ajouterJours(d, -jourSemaine(d));

/** Date du jour sur l'appareil (fuseau local), au format AAAA-MM-JJ. */
export function dateLocale(maintenant: Date): DateIso {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${maintenant.getFullYear()}-${p(maintenant.getMonth() + 1)}-${p(maintenant.getDate())}`;
}

/** Distance entre deux jours de la semaine, en tenant compte du passage d'une semaine à l'autre. */
export function distanceCirculaire(a: Jour, b: Jour): number {
  const d = Math.abs(a - b);
  return Math.min(d, 7 - d);
}

const formateurs = new Map<string, Intl.DateTimeFormat>();
export function formaterDate(d: DateIso, options: Intl.DateTimeFormatOptions, langue = 'fr-CA') {
  const cle = langue + JSON.stringify(options);
  let f = formateurs.get(cle);
  if (!f) {
    f = new Intl.DateTimeFormat(langue, { ...options, timeZone: 'UTC' });
    formateurs.set(cle, f);
  }
  return f.format(new Date(versUtc(d)));
}
