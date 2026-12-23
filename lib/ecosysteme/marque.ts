/**
 * Identité publique de la plateforme. Une seule source : interfaces, courriels, métadonnées, manifeste, messages
 * (« {marque} » dans messages/*.json). Seule la page hors ligne, fichier statique, répète le nom ; un test compare les
 * deux (tests/unit/nom-et-prix.test.ts).
 *
 * Le nom est une constante, et non une variable d'environnement : les textes d'accord le contiennent, et chaque accord
 * enregistré renvoie à une version précise de son texte (lib/domain/consentements.ts). Les identifiants techniques
 * gardent leur préfixe d'origine (RUNAX_*, runax-*) : les changer casserait les déploiements, les témoins et les
 * données gardées sur l'appareil sans rien apporter à la personne qui court.
 */
import type { Locale } from '@/lib/i18n/locales';

export const MARQUE = 'BENEX ATHLETIC';

/** La signature, phrase par phrase : le titre de l'accueil en met une par ligne. */
const SIGNATURE: Record<Locale, readonly string[]> = {
  fr: ['Entraîne-toi mieux.', 'Cours plus fort.', 'Va plus loin.'],
  en: ['Train smarter.', 'Run stronger.', 'Go further.'],
};

const POSITIONNEMENT_LOCAL: Record<Locale, string> = {
  fr: 'L’écosystème complet de la course à pied',
  en: 'The complete running ecosystem',
};

export function phrasesDeLaSignature(langue: Locale): readonly string[] {
  return SIGNATURE[langue];
}

export function signatureDe(langue: Locale): string {
  return SIGNATURE[langue].join(' ');
}

export function positionnementDe(langue: Locale): string {
  return POSITIONNEMENT_LOCAL[langue];
}
