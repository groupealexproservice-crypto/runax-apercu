import { apprendreIndex, communauteIndex, entrainementIndex, outilsIndex } from './rubriques';
import { coursFiches, methodesDuMonde } from './apprendre';
import { santeIndex, sante } from './sante';
import { athleteEtCoach, contact, faq, legal, sortieMontreal } from './runax';
import type { ContenuPage } from './types';

/**
 * Registre des pages de contenu rendues par la route catch-all. Les pages à outils, à formulaire
 * ou à logique (abonnement, vidéothèque, plan, plan du site) ont leur propre fichier de route.
 * Toute entrée ajoutée ici doit aussi figurer dans lib/navigation.ts.
 */
export const contenus: readonly ContenuPage[] = [
  apprendreIndex,
  ...coursFiches,
  methodesDuMonde,
  entrainementIndex,
  outilsIndex,
  santeIndex,
  ...sante,
  communauteIndex,
  sortieMontreal,
  athleteEtCoach,
  faq,
  contact,
  ...legal,
];

export function trouverContenu(href: string): ContenuPage | undefined {
  return contenus.find((c) => c.href === href);
}
