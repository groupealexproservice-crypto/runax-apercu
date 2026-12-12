export const locales = ['fr', 'en'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'fr';
/** Langues dont l'interface et les contenus sont complets. Les autres affichent « bientôt » et restent hors index. */
export const publishedLocales: readonly Locale[] = ['fr'];

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

/** Chemin public d'une page : le français n'a pas de préfixe, les autres langues en ont un. */
export function localePath(locale: Locale, path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (locale === defaultLocale) return clean;
  return clean === '/' ? `/${locale}` : `/${locale}${clean}`;
}

export const intlLocale: Record<Locale, string> = { fr: 'fr-CA', en: 'en-CA' };
