import { TAILLE_APERCU } from '@/lib/ecosysteme/couleurs-image';
import { MARQUE, signatureDe } from '@/lib/ecosysteme/marque';
import { intlLocale, type Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';

/**
 * Description du site dans une langue (messages/*.json), reprise dans les métadonnées et les données structurées. Lue
 * par des programmes, elle garde des espaces ordinaires (lib/i18n/typographie.ts).
 */
export function descriptionSite(langue: Locale): string {
  return getT(langue)('meta.defaultDescription').replaceAll('\u00a0', ' ');
}

/** Description française du site (manifeste de l'application, données structurées en français). */
export const DESCRIPTION_SITE = descriptionSite('fr');

/**
 * Aperçu d'une page partagée dans une messagerie ou un réseau (Open Graph). Une page qui donne le sien repart de ces
 * champs : Next.js remplace l'objet entier de la disposition, sans le compléter.
 */
export function apercuDePartage(langue: Locale) {
  return {
    siteName: MARQUE,
    locale: intlLocale[langue].replace('-', '_'),
    type: 'website' as const,
    // Une page sans image à elle montre celle du site, au logo officiel (app/partage.png/route.tsx).
    images: [{ url: `/partage.png?langue=${langue}`, ...TAILLE_APERCU, alt: `${MARQUE}. ${signatureDe(langue)}` }],
  };
}

/**
 * Chemins hors indexation : outils et formulaires, espace personnel, administration, profils et sorties
 * des membres. Partagé par robots.txt et le plan du site pour rester cohérent.
 */
export const CHEMINS_HORS_INDEX = [
  '/outils/import',
  '/contact',
  '/mon-espace',
  '/compte',
  '/administration',
  '/api',
  '/communaute/sorties',
  '/communaute/membres',
  // Challenges et événements entre membres : pages réservées aux comptes (#141).
  '/communaute/challenges',
  '/communaute/evenements',
  // Lien d'invitation : une clé. La page d'un club, elle, se met elle-même hors indexation (app/clubs/[slug]/page.tsx).
  '/clubs/invitation',
  // Espace pas encore ouvert : la page le dit, sans rien proposer à trouver (docs/organisations.md).
  '/organisations',
] as const;

export function estHorsIndex(chemin: string): boolean {
  return CHEMINS_HORS_INDEX.some((prefixe) => chemin === prefixe || chemin.startsWith(`${prefixe}/`));
}
