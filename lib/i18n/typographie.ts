import type { Locale } from './locales';

/**
 * Typographie française des contenus et des textes d'interface. Ils s'écrivent avec des espaces ordinaires ; à
 * l'affichage, celles qui précèdent « : ; ? ! », bordent les guillemets ou suivent un nombre (ou une marque « {km} »)
 * deviennent insécables. Une ligne ne commence donc jamais par un signe, et « 3 000 m » ne se coupe pas. L'anglais n'a
 * pas ces espaces. Un texte enregistré ou comparé (le titre d'un plan) et les données structurées gardent des espaces
 * ordinaires.
 */
export function typographier<T>(valeur: T): T {
  if (typeof valeur === 'string') {
    return valeur
      .replace(/ (?=[:;?!»])/g, '\u00a0')
      .replace(/(?<=«) /g, '\u00a0')
      .replace(/(?<=\d) (?=\d{3}(?!\d))/g, '\u00a0')
      .replace(/(?<=[\d}]) (?=(?:k?m|min|h|s)\b|[%$])/g, '\u00a0') as T;
  }
  if (Array.isArray(valeur)) return valeur.map((element: unknown) => typographier(element)) as T;
  if (valeur && typeof valeur === 'object') {
    return Object.fromEntries(Object.entries(valeur).map(([cle, element]) => [cle, typographier(element)])) as T;
  }
  return valeur;
}

/** Texte prêt à afficher dans une langue : typographié en français, inchangé dans les autres. */
export function typographierPour<T>(langue: Locale, valeur: T): T {
  return langue === 'fr' ? typographier(valeur) : valeur;
}

/** Textes d'interface par langue : la version française est typographiée une fois, au chargement du module. */
export function textesParLangue<T>(textes: Readonly<Record<Locale, T>>): Readonly<Record<Locale, T>> {
  return { ...textes, fr: typographier(textes.fr) };
}
