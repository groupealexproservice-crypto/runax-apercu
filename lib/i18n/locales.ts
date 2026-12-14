/**
 * Langues de l'interface. Le français est la langue par défaut, servie sans préfixe ; l'anglais est servi sous
 * « /en/… » seulement s'il est publié (RUNAX_LANGUES, lu au démarrage dans lib/config.ts). Tant qu'il ne l'est pas,
 * « /en/… » répond 404 et rien ne renvoie vers lui : ni le sélecteur de langue, ni le plan du site, ni les liens hreflang.
 * Ce module est pur : le navigateur l'utilise aussi (sélecteur de langue, liens).
 */
export const locales = ['fr', 'en'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale = 'fr' satisfies Locale;

/** En-tête posé par le proxy (proxy.ts) sur chaque requête : la langue de la page demandée. */
export const ENTETE_LANGUE = 'x-runax-langue';

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

function valeursDe(valeur: string | undefined): string[] {
  return (valeur ?? '')
    .split(',')
    .map((v) => v.trim().toLowerCase())
    .filter((v) => v !== '');
}

/**
 * Langues servies, d'après la valeur de RUNAX_LANGUES (« fr,en ») : le français toujours, les autres seulement si
 * elles y figurent. L'ordre suit `locales`. Une valeur inconnue est ignorée ici ; le contrôle de démarrage
 * (lireConfigurationLangues) la refuse avant la première requête.
 */
export function languesServies(valeur: string | undefined): readonly Locale[] {
  const demandees = valeursDe(valeur).filter(isLocale);
  return locales.filter((l) => l === defaultLocale || demandees.includes(l));
}

export class ErreurConfigurationLangues extends Error {}

/**
 * Contrôle de démarrage (lib/serveur/demarrage.ts) : chaque valeur de RUNAX_LANGUES doit être une langue de
 * l'interface. Une faute de frappe (« eng ») arrête le serveur au lieu de laisser croire que l'anglais est publié.
 */
export function lireConfigurationLangues(env: Record<string, string | undefined>): readonly Locale[] {
  const inconnues = valeursDe(env.RUNAX_LANGUES).filter((v) => !isLocale(v));
  if (inconnues.length > 0) {
    throw new ErreurConfigurationLangues(
      `RUNAX_LANGUES contient ${inconnues.map((v) => `« ${v} »`).join(', ')} : valeurs permises, ${locales.join(', ')}.`,
    );
  }
  return languesServies(env.RUNAX_LANGUES);
}

/** Chemin public d'une page : le français n'a pas de préfixe, les autres langues en ont un. */
export function localePath(locale: Locale, path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (locale === defaultLocale) return clean;
  return clean === '/' ? `/${locale}` : `/${locale}${clean}`;
}

/**
 * Langue d'un chemin public et chemin de la page sans son préfixe : « /en/outils » → anglais, « /outils » ;
 * « /outils » → français, « /outils ». Seuls les préfixes d'autres langues que le français sont reconnus.
 */
export function langueDuChemin(chemin: string): { langue: Locale; page: string } {
  for (const langue of locales) {
    if (langue === defaultLocale) continue;
    if (chemin === `/${langue}`) return { langue, page: '/' };
    if (chemin.startsWith(`/${langue}/`)) return { langue, page: chemin.slice(langue.length + 1) };
  }
  return { langue: defaultLocale, page: chemin };
}

export const intlLocale: Record<Locale, string> = { fr: 'fr-CA', en: 'en-CA' };

/** Nom de chaque langue dans cette langue même, pour le sélecteur (lu avec l'attribut lang correspondant). */
export const nomsDesLangues: Record<Locale, string> = { fr: 'Français', en: 'English' };
