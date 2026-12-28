/**
 * Seuils mesurés en laboratoire et zones d'allure qu'ils donnent. Méthode, sources et limites :
 * docs/science/zones-et-tests-de-terrain.md (méthode C) et docs/science/mesures-laboratoire-decision.md.
 * Rien n'est estimé ici : les deux vitesses viennent d'un rapport de test. Fonctions pures, sans horloge.
 */
import { estDateIso } from '@/lib/domain/validation';
import { joursEntre } from '@/lib/intelligence/dates';
import { ALLURE_MAX_S_KM, ALLURE_MIN_S_KM } from '@/lib/intelligence/prediction-course';

/** Bornes de saisie, tirées des allures que l'estimation de course accepte déjà : 5 et 24 km/h. Pas une norme. */
export const VITESSE_MIN_KMH = 3600 / ALLURE_MAX_S_KM;
export const VITESSE_MAX_KMH = 3600 / ALLURE_MIN_S_KM;

export const DATE_MESURE_MIN = '1950-01-01';

/** Règle interne appuyée sur des repères publiés, pas un seuil validé : voir « Quand une zone est dite ancienne ». */
export const JOURS_MESURE_ANCIENNE = 42;

export interface SeuilsSaisis {
  date: string;
  seuil1KmH: number;
  seuil2KmH: number;
}

export type RefusSeuils = 'date' | 'dateFuture' | 'vitesse' | 'ordre';

/** « 12,5 » ou « 12.5 » : deux décimales au plus. Null si la saisie ne se lit pas ; les bornes se vérifient ensuite. */
export function lireVitesseKmH(saisie: string): number | null {
  const texte = saisie.trim().replace(',', '.');
  return /^\d{1,2}(\.\d{1,2})?$/.test(texte) ? Number(texte) : null;
}

function vitesseAdmise(vitesse: number): boolean {
  return Number.isFinite(vitesse) && vitesse >= VITESSE_MIN_KMH && vitesse <= VITESSE_MAX_KMH;
}

/** Raison de refuser chaque champ ; vide si la mesure donne trois zones. */
export function refusSeuils(
  { date, seuil1KmH, seuil2KmH }: SeuilsSaisis,
  aujourdhui: string,
): Partial<Record<keyof SeuilsSaisis, RefusSeuils>> {
  const refus: Partial<Record<keyof SeuilsSaisis, RefusSeuils>> = {};
  if (!estDateIso(date) || date < DATE_MESURE_MIN) refus.date = 'date';
  else if (date > aujourdhui) refus.date = 'dateFuture';
  if (!vitesseAdmise(seuil1KmH)) refus.seuil1KmH = 'vitesse';
  if (!vitesseAdmise(seuil2KmH)) refus.seuil2KmH = 'vitesse';
  if (!refus.seuil1KmH && !refus.seuil2KmH && seuil2KmH <= seuil1KmH) refus.seuil2KmH = 'ordre';
  return refus;
}

/** Allures (s/km) aux deux limites. Zone 1 : plus lent que la première ; zone 3 : plus rapide que la seconde. */
export function alluresDesSeuils({ seuil1KmH, seuil2KmH }: Pick<SeuilsSaisis, 'seuil1KmH' | 'seuil2KmH'>): {
  seuil1SKm: number;
  seuil2SKm: number;
} {
  return { seuil1SKm: 3600 / seuil1KmH, seuil2SKm: 3600 / seuil2KmH };
}

/** Vrai au-delà de 42 jours : la mesure reste visible avec sa date, ni corrigée ni prolongée par un calcul. */
export function mesureAncienne(date: string, aujourdhui: string): boolean {
  const jours = joursEntre(date, aujourdhui);
  return jours !== null && jours > JOURS_MESURE_ANCIENNE;
}
