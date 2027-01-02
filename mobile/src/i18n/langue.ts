export type Langue = 'fr' | 'en';

export const LANGUES: readonly Langue[] = ['fr', 'en'];

export function estLangue(valeur: string): valeur is Langue {
  return valeur === 'fr' || valeur === 'en';
}

export function autreLangue(langue: Langue): Langue {
  return langue === 'fr' ? 'en' : 'fr';
}
