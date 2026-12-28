/**
 * Une limite d'allure tirée d'un test de terrain, avec sa largeur. Méthodes A (30 minutes) et B (vitesse critique), sources
 * et limites : docs/science/zones-et-tests-de-terrain.md. Fonctions pures, sans horloge. Une seule course ou l'âge ne
 * donnent aucune limite.
 */
import { estDateIso } from '@/lib/domain/validation';
import { DATE_MESURE_MIN, VITESSE_MAX_KMH, VITESSE_MIN_KMH } from './seuils';

export const DUREE_TEST_30_S = 1800;
/** Erreur type publiée de l'estimation : McGehee et coll. 2005, 27 coureurs et triathlètes de compétition. */
export const ERREUR_TEST_30_MS = 0.21;

export const ESSAIS_REQUIS = 3;
export const DUREE_ESSAI_MIN_S = 120;
export const DUREE_ESSAI_MAX_S = 900;
/** Écart publié entre l'essai le plus court et le plus long : plus près, la pente ne se lit pas. */
export const ECART_ESSAIS_MIN_S = 300;
/** Erreurs types publiées : Galbraith et coll. 2014, dix coureurs. La réserve n'est connue qu'à 88 m près. */
export const ERREUR_VITESSE_CRITIQUE_MS = 0.14;
export const ERREUR_RESERVE_M = 88;

export interface Essai {
  distanceM: number;
  dureeS: number;
}

export interface LimiteAllure {
  vitesseMS: number;
  erreurMS: number;
  /** Allures en s/km : la limite, puis les deux bords de sa largeur. */
  allureSKm: number;
  lenteSKm: number;
  rapideSKm: number;
}

export interface LectureEssais extends LimiteAllure {
  /** D′, en mètres : ordonnée de la droite. */
  reserveM: number;
}

export type RefusEssai = 'distanceEssai' | 'dureeEssai' | 'vitesseEssai';
export type RefusSerie =
  'nombreEssais' | 'distancesIdentiques' | 'vitesseNeBaissePas' | 'essaisTropProches' | 'essaisIrreguliers';
export type RefusDate = 'date' | 'dateFuture';

export function refusDate(date: string, aujourdhui: string): RefusDate | null {
  if (!estDateIso(date) || date < DATE_MESURE_MIN) return 'date';
  return date > aujourdhui ? 'dateFuture' : null;
}

/** Null si un bord de la plage sort des allures de course admises (5 à 24 km/h) : elle ne dirait plus rien. */
function limiteAllure(vitesseMS: number, erreurMS: number): LimiteAllure | null {
  const [lente, rapide] = [vitesseMS - erreurMS, vitesseMS + erreurMS];
  if (!(lente * 3.6 >= VITESSE_MIN_KMH && rapide * 3.6 <= VITESSE_MAX_KMH)) return null;
  return {
    vitesseMS,
    erreurMS,
    allureSKm: 1000 / vitesseMS,
    lenteSKm: 1000 / lente,
    rapideSKm: 1000 / rapide,
  };
}

/** Distances que le test de 30 minutes accepte, en kilomètres : celles dont toute la plage reste dans les allures admises. */
export const DISTANCE_30_MIN_KM = ((VITESSE_MIN_KMH / 3.6 + ERREUR_TEST_30_MS) * DUREE_TEST_30_S) / 1000;
export const DISTANCE_30_MAX_KM = ((VITESSE_MAX_KMH / 3.6 - ERREUR_TEST_30_MS) * DUREE_TEST_30_S) / 1000;

/** Méthode A : vitesse moyenne tenue 30 minutes. Null si la distance n'est pas plausible. */
export function lireTest30(distanceM: number): LimiteAllure | null {
  return Number.isFinite(distanceM) ? limiteAllure(distanceM / DUREE_TEST_30_S, ERREUR_TEST_30_MS) : null;
}

/** Raison de refuser chaque champ d'un essai seul ; vide s'il peut entrer dans une série. */
export function refusEssai({ distanceM, dureeS }: Essai): Partial<Record<keyof Essai, RefusEssai>> {
  const refus: Partial<Record<keyof Essai, RefusEssai>> = {};
  if (!Number.isFinite(distanceM) || distanceM <= 0) refus.distanceM = 'distanceEssai';
  if (!Number.isFinite(dureeS) || dureeS < DUREE_ESSAI_MIN_S || dureeS > DUREE_ESSAI_MAX_S) refus.dureeS = 'dureeEssai';
  const kmH = (distanceM / dureeS) * 3.6;
  if (!refus.distanceM && !refus.dureeS && (kmH < VITESSE_MIN_KMH || kmH > VITESSE_MAX_KMH))
    refus.dureeS = 'vitesseEssai';
  return refus;
}

export function duPlusCourtAuPlusLong(essais: readonly Essai[]): Essai[] {
  return [...essais].sort((a, b) => a.distanceM - b.distanceM || a.dureeS - b.dureeS);
}

/**
 * Méthode B : droite des moindres carrés D = VC × t + D′ sur trois essais du même jour. La largeur est l'erreur type
 * publiée, ou celle de la pente si les essais s'écartent davantage de la droite. Quand la vitesse baisse à chaque essai
 * plus long, VC et D′ sont positifs : aucun refus n'est nécessaire pour eux.
 */
export function lireEssais(essais: readonly Essai[]): LectureEssais | { refus: RefusEssai | RefusSerie } {
  if (essais.length !== ESSAIS_REQUIS) return { refus: 'nombreEssais' };
  for (const essai of essais) {
    const [refus] = Object.values(refusEssai(essai));
    if (refus) return { refus };
  }
  const tries = duPlusCourtAuPlusLong(essais);
  for (const [i, essai] of tries.slice(1).entries()) {
    const plusCourt = tries[i]!;
    if (essai.distanceM === plusCourt.distanceM) return { refus: 'distancesIdentiques' };
    if (essai.distanceM / essai.dureeS >= plusCourt.distanceM / plusCourt.dureeS)
      return { refus: 'vitesseNeBaissePas' };
  }
  if (tries.at(-1)!.dureeS - tries[0]!.dureeS < ECART_ESSAIS_MIN_S) return { refus: 'essaisTropProches' };

  const moyenne = (valeur: (essai: Essai) => number) => tries.reduce((s, e) => s + valeur(e), 0) / tries.length;
  const [t, d] = [moyenne((e) => e.dureeS), moyenne((e) => e.distanceM)];
  const etendue = tries.reduce((s, e) => s + (e.dureeS - t) ** 2, 0);
  const vitesse = tries.reduce((s, e) => s + (e.dureeS - t) * (e.distanceM - d), 0) / etendue;
  const reserveM = d - vitesse * t;
  const ecarts = tries.reduce((s, e) => s + (e.distanceM - (vitesse * e.dureeS + reserveM)) ** 2, 0);
  const erreurPente = Math.sqrt(ecarts / (tries.length - 2) / etendue);
  const limite = limiteAllure(vitesse, Math.max(ERREUR_VITESSE_CRITIQUE_MS, erreurPente));
  return limite ? { ...limite, reserveM } : { refus: 'essaisIrreguliers' };
}

/** « 1 200 » ou « 1200 » : des mètres entiers. NaN si la saisie ne se lit pas. */
export function lireMetres(saisie: string): number {
  const chiffres = saisie.replace(/\s/g, '');
  return /^\d{1,5}$/.test(chiffres) ? Number(chiffres) : Number.NaN;
}
