import { defaultLocale, type Locale } from '@/lib/i18n/locales';
import { typographier } from '@/lib/i18n/typographie';
import { apprendreIndex, entrainementIndex, outilsIndex } from './rubriques';
import { coursFiches, methodesDuMonde } from './apprendre';
import { apprendreEn } from './apprendre-en';
import { entrainementEn } from './entrainement-en';
import { legalEn } from './legal-en';
import { santeIndex, sante } from './sante';
import { santeEn } from './sante-en';
import { athleteEtCoach, contact, faq, legal, sortieMontreal } from './runax';
import { runaxEn } from './runax-en';
import type { ContenuPage } from './types';

/**
 * Registre des pages de contenu rendues par la route catch-all. Les pages à outils, à formulaire
 * ou à logique (abonnement, vidéothèque, plan, plan du site) ont leur propre fichier de route.
 * Toute entrée ajoutée ici doit aussi figurer dans lib/navigation.ts.
 */
export const contenus: readonly ContenuPage[] = typographier([
  apprendreIndex,
  ...coursFiches,
  methodesDuMonde,
  entrainementIndex,
  outilsIndex,
  santeIndex,
  ...sante,
  sortieMontreal,
  athleteEtCoach,
  faq,
  contact,
  ...legal,
]);

/**
 * Traductions des pages de contenu, par langue autre que le français : même adresse que la page française. Une page
 * n'est servie dans une langue que si elle figure aussi dans la liste des pages traduites (lib/i18n/pages.ts).
 */
const TRADUCTIONS: Readonly<Record<Exclude<Locale, typeof defaultLocale>, readonly ContenuPage[]>> = {
  en: [...legalEn, ...runaxEn, ...entrainementEn, ...apprendreEn, ...santeEn],
};

/** Pages de contenu traduites dans une langue (aucune pour le français, qui est la langue des pages d'origine). */
export function contenusTraduits(langue: Locale): readonly ContenuPage[] {
  return langue === defaultLocale ? [] : TRADUCTIONS[langue];
}

/**
 * Page de contenu dans une langue. En français, la page d'origine ; dans une autre langue, sa traduction seulement :
 * une page non traduite n'est jamais servie en français sous une adresse d'une autre langue.
 */
export function trouverContenu(href: string, langue: Locale = defaultLocale): ContenuPage | undefined {
  const pages = langue === defaultLocale ? contenus : contenusTraduits(langue);
  return pages.find((c) => c.href === href);
}
