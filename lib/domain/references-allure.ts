/**
 * Allures de référence (docs/performance-lab.md) : la performance dont se tirent les allures d'entraînement, et ce qui se
 * passe quand elle change. Fonctions pures.
 *
 * Aucune allure ne change en silence. Une performance du journal propose, elle n'applique rien ; chaque changement est
 * une version, avec son motif, et se défait. Plus il accélère, plus il se vérifie : le coach décide au-delà de 3 %, et
 * rien n'accélère pendant qu'une alerte attend. Les seuils sont un choix du site, à relire par un professionnel : d'une
 * course à l'autre, un même coureur varie déjà de 1 à 4 % (Hopkins et Hewson, 2001).
 */
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { referencePourEstimer, type SortieDeReference } from './estimations';
import { DATE_PLANCHER, MOIS_AVANT_CONFIRMATION, moisDepuis } from './mesures';
import { allureImpossible } from './qualite-donnees';
import { EXPOSANT_RIEGEL } from './riegel';
import { parseTemps } from './temps';
import { echec, estDateIso, reussi, type ErreurChamp, type Resultat } from './validation';

export const STATUTS_REFERENCE = ['proposee', 'a-valider', 'en-vigueur', 'remplacee', 'refusee'] as const;
export type StatutReference = (typeof STATUTS_REFERENCE)[number];
/** Statuts qui attendent une décision : celle de la personne, ou celle de son coach. */
export const STATUTS_EN_ATTENTE = ['proposee', 'a-valider'] as const satisfies readonly StatutReference[];

export const ORIGINES_REFERENCE = ['journal', 'test', 'saisie', 'coach', 'retour'] as const;
export type OrigineReference = (typeof ORIGINES_REFERENCE)[number];

export const RAISON_REFERENCE_MAX = 300;
/** Une référence va de 3 km au marathon : plus court ou plus long, la formule n'en tire rien de sûr. */
export const DISTANCE_REFERENCE = { minM: 3_000, maxM: 42_195 } as const;

export interface PerformanceDatee {
  distanceM: number;
  dureeS: number;
  realiseeLe: string;
  /** Sortie du journal d'où elle vient. */
  sortieId: string | null;
}

type Performance = Pick<PerformanceDatee, 'distanceM' | 'dureeS'>;

const equivalent10km = ({ distanceM, dureeS }: Performance) => dureeS * (10_000 / distanceM) ** EXPOSANT_RIEGEL;

/** Écart en pour cent, à distance égale. Négatif : la seconde performance est plus rapide. */
export function ecartPct(avant: Performance, apres: Performance): number {
  const reference = equivalent10km(avant);
  const ecart = Math.round(((equivalent10km(apres) - reference) / reference) * 1000) / 10;
  return ecart === 0 ? 0 : ecart;
}

export type NiveauRisque = 'faible' | 'modere' | 'eleve';
export const SEUILS_RISQUE = { modere: 3, eleve: 6 } as const;

/** Risque d'un changement : seul ce qui accélère en a. `null` : aucune référence avant. */
export function niveauDeRisque(ecart: number | null): NiveauRisque {
  if (ecart === null || ecart >= -SEUILS_RISQUE.modere) return 'faible';
  return ecart >= -SEUILS_RISQUE.eleve ? 'modere' : 'eleve';
}

/** « athlete-confirme » : la personne décide, après avoir confirmé que la distance et le temps sont justes. */
export type Decision = 'athlete' | 'athlete-confirme' | 'coach' | 'attendre';

export function decisionDe(ecart: number | null, { coach, alerte }: { coach: boolean; alerte: boolean }): Decision {
  if (alerte && ecart !== null && ecart < 0) return 'attendre';
  if (niveauDeRisque(ecart) === 'faible') return 'athlete';
  return coach ? 'coach' : 'athlete-confirme';
}

export type SortieDeProposition = SortieDeReference;

export type MotifProposition = 'premiere' | 'plus-rapide' | 'plus-recente' | 'corrigee';

export interface PropositionReference {
  motif: MotifProposition;
  performance: PerformanceDatee;
  ecart: number | null;
}

/** Sous cet écart, une nouvelle performance ne change rien d'utile. */
const ECART_UTILE = 1;

/**
 * Ce que le journal propose : la meilleure performance récente, si elle change vraiment quelque chose. Une performance
 * plus lente n'est proposée que quand la référence a vieilli. Une performance refusée ne revient pas.
 */
export function propositionDuJournal(
  enVigueur: PerformanceDatee | null,
  sorties: readonly SortieDeProposition[],
  refusees: readonly PerformanceDatee[],
  aujourdhui: string,
): PropositionReference | null {
  const refusee = ({ id, distanceM, dureeS }: SortieDeProposition) =>
    refusees.some((r) => r.sortieId === id && r.distanceM === distanceM && r.dureeS === dureeS);
  const sortie = referencePourEstimer(
    sorties.filter((candidate) => candidate.distanceM <= DISTANCE_REFERENCE.maxM * 1.02 && !refusee(candidate)),
    aujourdhui,
  );
  if (sortie === null) return null;
  const { distanceM, dureeS } = sortie;
  const performance = { distanceM, dureeS, realiseeLe: sortie.date, sortieId: sortie.id };
  if (enVigueur === null) return { motif: 'premiere', performance, ecart: null };

  const ecart = ecartPct(enVigueur, performance);
  if (sortie.id === enVigueur.sortieId) {
    const memes = distanceM === enVigueur.distanceM && dureeS === enVigueur.dureeS;
    return memes ? null : { motif: 'corrigee', performance, ecart };
  }
  if (ecart <= -ECART_UTILE) return { motif: 'plus-rapide', performance, ecart };
  const vieillie = moisDepuis(enVigueur.realiseeLe, aujourdhui) >= MOIS_AVANT_CONFIRMATION;
  return vieillie ? { motif: 'plus-recente', performance, ecart } : null;
}

export interface SaisiePerformance {
  distanceKm: string;
  duree: string;
  date: string;
}

/** Une course d'avant le journal, écrite à la main. */
export function validerPerformance(
  saisie: SaisiePerformance,
  aujourdhui: string,
  langue: Locale,
): Resultat<Omit<PerformanceDatee, 'sortieId'>> {
  const t = getT(langue);
  const erreurs: ErreurChamp[] = [];
  const { minM, maxM } = DISTANCE_REFERENCE;
  const brut = saisie.distanceKm.trim().replace(',', '.');
  const distanceM = /^\d+(\.\d{1,3})?$/.test(brut) ? Math.round(Number(brut) * 1000) : 0;
  const lisible = distanceM >= minM && distanceM <= maxM * 1.01;
  if (!lisible) {
    const message = t('lab.errors.referenceDistance', { min: minM / 1000, max: Math.floor(maxM / 1000) });
    erreurs.push({ champ: 'distanceKm', message });
  }
  const dureeS = saisie.duree.includes(':') ? parseTemps(saisie.duree) : null;
  if (dureeS === null || dureeS <= 0) erreurs.push({ champ: 'duree', message: t('lab.errors.referenceTime') });
  else if (lisible && allureImpossible(distanceM, dureeS)) {
    erreurs.push({ champ: 'duree', message: t('lab.errors.referencePace') });
  }
  const realiseeLe = saisie.date.trim();
  if (!estDateIso(realiseeLe) || realiseeLe < DATE_PLANCHER || realiseeLe > aujourdhui) {
    erreurs.push({ champ: 'date', message: t('lab.errors.date') });
  }
  if (erreurs.length > 0 || dureeS === null) return echec(erreurs);
  return reussi({ distanceM, dureeS, realiseeLe });
}
