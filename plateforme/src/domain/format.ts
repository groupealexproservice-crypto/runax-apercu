/** Formats dépendant de la langue. Les prix restent en dollars canadiens dans toutes les langues. */
export type Langue = 'fr' | 'en';

const locales: Record<Langue, string> = { fr: 'fr-CA', en: 'en-CA' };

export function formaterPrix(cents: number, langue: Langue): string {
  const entier = cents % 100 === 0;
  return new Intl.NumberFormat(locales[langue], {
    style: 'currency',
    currency: 'CAD',
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: entier ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function formaterTaux(millipourcent: number, langue: Langue): string {
  return (
    new Intl.NumberFormat(locales[langue], { maximumFractionDigits: 3 }).format(
      millipourcent / 1000,
    ) + (langue === 'fr' ? ' %' : '%')
  );
}
