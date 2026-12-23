/**
 * Taxes de vente. Montants en cents entiers pour éviter les erreurs d'arrondi.
 * Québec : TPS 5 % ; TVQ 9,975 % calculée sur le prix HT (sans la TPS).
 * Les autres provinces ne sont pas encore décidées : elles ne sont jamais calculées ici.
 */
import type { Locale } from '@/lib/i18n/locales';

export const TAUX_TPS = 0.05;
export const TAUX_TVQ = 0.09975;

/** Abonnement unique : 35 $ CA HT par mois. */
export const PRIX_ABONNEMENT_HT_CENTS = 3500;

export interface DetailTaxes {
  htCents: number;
  tpsCents: number;
  tvqCents: number;
  ttcCents: number;
}

export function calculerTaxesQuebec(htCents: number): DetailTaxes {
  if (!Number.isInteger(htCents) || htCents < 0) {
    throw new RangeError('Le montant HT doit être un entier de cents positif ou nul.');
  }
  const tpsCents = Math.round(htCents * TAUX_TPS);
  const tvqCents = Math.round(htCents * TAUX_TVQ);
  return { htCents, tpsCents, tvqCents, ttcCents: htCents + tpsCents + tvqCents };
}

/**
 * Montant écrit à la manière de la langue : « 40,24 $ » en français (format québécois, espaces insécables),
 * « CA$40.24 » en anglais (la devise précisée, comme dans les conditions d'utilisation anglaises).
 */
export function formaterMontant(cents: number, langue: Locale = 'fr'): string {
  const signe = cents < 0 ? '-' : '';
  const absolu = Math.abs(cents);
  const dollars = Math.floor(absolu / 100);
  const reste = String(absolu % 100).padStart(2, '0');
  if (langue === 'en') return `${signe}CA$${String(dollars).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${reste}`;
  const groupes = String(dollars).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${signe}${groupes},${reste} $`;
}

/** Prix mensuel annoncé dans une phrase, sans les cents s'il est rond : « 35 $ » en français, « CA$35 » en anglais. */
export function prixMensuel(langue: Locale, cents: number = PRIX_ABONNEMENT_HT_CENTS): string {
  return formaterMontant(cents, langue).replace(/[,.]00(?=\u00a0|$)/, '');
}

/** Taux en pourcentage : « 9,975 % » en français (espace insécable, comme les montants), « 9.975% » en anglais. */
export function formaterTaux(taux: number, langue: Locale = 'fr'): string {
  const pourcent = String(Math.round(taux * 100_000) / 1000);
  return langue === 'en' ? `${pourcent}%` : `${pourcent.replace('.', ',')} %`;
}
