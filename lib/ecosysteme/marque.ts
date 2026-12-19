/**
 * Identité publique de la plateforme. Une seule source : interfaces, courriels, métadonnées, manifeste.
 * Les variables d'environnement gardent le préfixe technique historique (RUNAX_*) : les changer casserait
 * les déploiements et les tests sans rien apporter à la personne qui court.
 */
import type { Locale } from '@/lib/i18n/locales';

export const MARQUE = 'BENEX ATHLETIC';
export const MARQUE_COURTE = 'BENEX';
/** Nom précédent, conservé pour les redirections et les identifiants techniques. */
export const ANCIEN_NOM = 'RUNAX';

export const POSITIONNEMENT = 'THE COMPLETE RUNNING ECOSYSTEM';

const SIGNATURE: Record<Locale, string> = {
  fr: 'Entraîne-toi mieux. Cours plus fort. Va plus loin.',
  en: 'Train smarter. Run stronger. Go further.',
};

const POSITIONNEMENT_LOCAL: Record<Locale, string> = {
  fr: 'L’écosystème complet de la course à pied',
  en: 'The complete running ecosystem',
};

export function signatureDe(langue: Locale): string {
  return SIGNATURE[langue];
}

export function positionnementDe(langue: Locale): string {
  return POSITIONNEMENT_LOCAL[langue];
}
