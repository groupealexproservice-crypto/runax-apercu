import type { Langue } from '@/domain/format';
import { fr, type Messages } from './fr';
import { en } from './en';

export const langues = ['fr', 'en'] as const satisfies readonly Langue[];
export const nomsLangues: Record<Langue, string> = { fr: 'Français', en: 'English' };

const catalogue: Record<Langue, Messages> = { fr, en };

export function messages(langue: Langue): Messages {
  return catalogue[langue];
}

export function langueDepuisChemin(pathname: string): Langue {
  return pathname.startsWith('/en') ? 'en' : 'fr';
}
