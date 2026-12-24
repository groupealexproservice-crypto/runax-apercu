/**
 * F2 — Analyse de charge et de séances (mode déterministe local, zéro coût API).
 *
 * Étend `lib/domain/performance.ts` avec :
 * - tendances sur plusieurs semaines civiles (lundi au dimanche),
 * - écart entre séances prévues d'une semaine de plan et sorties enregistrées,
 * - repères prudents de progression (jamais un diagnostic médical ni sportif).
 *
 * Toute sortie non autorisée pour l'IA (ex. provenance Strava) est exclue avant calcul.
 */

import { type SemaineDatee } from '../calendrier-plan';
import { lundiDe, type SeanceCharge } from '../performance';
import { filtrerDonneesPourIa, MENTION_SANTE_GENERALE, type DonneeAvecOrigine } from './garde-fous';

export interface SeanceChargeIa extends SeanceCharge, DonneeAvecOrigine {
  /** Identifiant de sortie ou étiquette libre (facultatif). */
  id?: string;
}

export interface SemaineCharge {
  /** Lundi de la semaine civile (AAAA-MM-JJ). */
  lundi: string;
  /** Dimanche de la semaine civile (AAAA-MM-JJ). */
  dimanche: string;
  sorties: number;
  distanceM: number;
  dureeS: number;
}

export type TendanceCharge =
  | 'vide'
  | 'reprise'
  | 'baisse'
  | 'stable'
  | 'hausse_moderee'
  | 'hausse_marquee';

export interface AnalyseTendancesCharge {
  /** Nombre de semaines civiles analysées (ordre chronologique, la dernière étant la semaine courante). */
  nbSemaines: number;
  semaines: SemaineCharge[];
  /** Moyenne de distance (mètres) sur les semaines précédentes actives (hors semaine courante). */
  moyennePrecedenteM: number;
  /** Variation en pourcentage de la semaine courante vs la moyenne précédente (null si non calculable). */
  variationPourcent: number | null;
  tendance: TendanceCharge;
  /** Vrai si la hausse dépasse le seuil prudent (+25 % vs moyenne précédente). */
  alerteSurcharge: boolean;
  /** Nombre de sorties exclues par conformité (Strava ou `usageIaAutorise: false`). */
  sortiesExclues: number;
  /** Repère lisible en français du Québec, présenté comme observation et non comme diagnostic. */
  repere: string;
  avertissementSante: string;
}

export interface EcartSemainePlan {
  numeroSemaine: number;
  debut: string;
  fin: string;
  /** Séances actives prévues dans le plan (hors jours de `repos`). */
  seancesPrevues: number;
  /** Sorties enregistrées dans le journal sur cette semaine civile (autorisées pour l'IA). */
  sortiesRealisees: number;
  dureePrevueMin: number;
  dureeRealiseeMin: number;
  /** Pourcentage de réalisation basé sur le nombre de séances actives (borné entre 0 et 100, ou 100 si 0 prévue). */
  tauxAdherencePourcent: number;
  /** Écart de durée en minutes (réalisé - prévu). */
  ecartDureeMin: number;
  sortiesExclues: number;
}

/** Seuil prudent au-delà duquel une hausse hebdomadaire est signalée comme marquée (+25 %). */
export const SEUIL_HAUSSE_MARQUEE_PCT = 25;
/** Seuil de hausse modérée (+10 %). */
export const SEUIL_HAUSSE_MODEREE_PCT = 10;
/** Seuil de baisse (-15 %). */
export const SEUIL_BAISSE_PCT = -15;

function ajouterJoursIso(dateIso: string, jours: number): string {
  const [annee, mois, jour] = dateIso.split('-').map(Number);
  const utc = new Date(Date.UTC(annee ?? 0, (mois ?? 1) - 1, jour ?? 1));
  utc.setUTCDate(utc.getUTCDate() + jours);
  return utc.toISOString().slice(0, 10);
}

/**
 * Calcule la tendance de charge sur `nbSemaines` semaines civiles (par défaut 4, borné entre 2 et 12).
 * Retourne des repères prudents ; ne pose aucun diagnostic.
 */
export function analyserTendancesCharge(
  seances: readonly SeanceChargeIa[],
  aujourdhui: string,
  nbSemaines = 4,
): AnalyseTendancesCharge {
  const fenetre = Math.min(12, Math.max(2, Math.trunc(nbSemaines)));
  const lundiCourant = lundiDe(aujourdhui);
  const { autorisees, exclues } = filtrerDonneesPourIa(seances);

  if (!lundiCourant) {
    return {
      nbSemaines: fenetre,
      semaines: [],
      moyennePrecedenteM: 0,
      variationPourcent: null,
      tendance: 'vide',
      alerteSurcharge: false,
      sortiesExclues: exclues,
      repere: 'Date de référence invalide : impossible de calculer les repères de charge.',
      avertissementSante: MENTION_SANTE_GENERALE,
    };
  }

  const semaines: SemaineCharge[] = [];
  for (let i = fenetre - 1; i >= 0; i -= 1) {
    const lundi = ajouterJoursIso(lundiCourant, -i * 7);
    const dimanche = ajouterJoursIso(lundi, 6);
    semaines.push({ lundi, dimanche, sorties: 0, distanceM: 0, dureeS: 0 });
  }

  let totalSortiesValides = 0;
  for (const seance of autorisees) {
    if (!lundiDe(seance.date) || seance.distanceM < 0 || seance.dureeS < 0) continue;
    if (seance.date > aujourdhui) continue;
    for (const sem of semaines) {
      if (seance.date >= sem.lundi && seance.date <= sem.dimanche) {
        sem.sorties += 1;
        sem.distanceM += seance.distanceM;
        sem.dureeS += seance.dureeS;
        totalSortiesValides += 1;
        break;
      }
    }
  }

  const courante = semaines[semaines.length - 1]!;
  const precedentes = semaines.slice(0, -1);
  const precedentesActives = precedentes.filter((s) => s.distanceM > 0);
  const moyennePrecedenteM =
    precedentesActives.length > 0
      ? Math.round(
          precedentesActives.reduce((acc, s) => acc + s.distanceM, 0) / precedentesActives.length,
        )
      : 0;

  let tendance: TendanceCharge;
  let variationPourcent: number | null = null;

  if (totalSortiesValides === 0) {
    tendance = 'vide';
  } else if (moyennePrecedenteM === 0) {
    tendance = courante.distanceM > 0 ? 'reprise' : 'vide';
  } else {
    variationPourcent = Math.round(((courante.distanceM - moyennePrecedenteM) / moyennePrecedenteM) * 100);
    if (variationPourcent > SEUIL_HAUSSE_MARQUEE_PCT) {
      tendance = 'hausse_marquee';
    } else if (variationPourcent > SEUIL_HAUSSE_MODEREE_PCT) {
      tendance = 'hausse_moderee';
    } else if (variationPourcent < SEUIL_BAISSE_PCT) {
      tendance = 'baisse';
    } else {
      tendance = 'stable';
    }
  }

  const alerteSurcharge = tendance === 'hausse_marquee';

  return {
    nbSemaines: fenetre,
    semaines,
    moyennePrecedenteM,
    variationPourcent,
    tendance,
    alerteSurcharge,
    sortiesExclues: exclues,
    repere: formulerRepere(tendance, variationPourcent),
    avertissementSante: MENTION_SANTE_GENERALE,
  };
}

function formulerRepere(tendance: TendanceCharge, variationPct: number | null): string {
  const pct = variationPct ?? 0;
  switch (tendance) {
    case 'vide':
      return 'Aucune sortie autorisée sur la période observée. Commencez progressivement si vous reprenez.';
    case 'reprise':
      return 'Reprise observée après des semaines sans volume enregistré. Gardez des sorties faciles et progressives.';
    case 'baisse':
      return `Volume hebdomadaire en baisse (${pct} % par rapport à votre moyenne récente). Si c’est une semaine allégée ou un imprévu, évitez de rattraper le volume d’un seul coup.`;
    case 'stable':
      return `Volume hebdomadaire stable (${pct} % par rapport à votre moyenne récente).`;
    case 'hausse_moderee':
      return `Hausse modérée du volume (+${pct} % par rapport à votre moyenne récente). Restez attentif à votre récupération.`;
    case 'hausse_marquee':
      return `Hausse marquée du volume (+${pct} % par rapport à votre moyenne récente). Par prudence, un allègement ou la validation d’un entraîneur est recommandé.`;
  }
}

/**
 * Compare les séances actives prévues d'une semaine datée du plan aux sorties du journal.
 * Exclut automatiquement les sorties Strava ou marquées `usageIaAutorise: false`.
 */
export function comparerSemainePlanEtJournal(
  semainePlan: SemaineDatee,
  seances: readonly SeanceChargeIa[],
): EcartSemainePlan {
  const { autorisees, exclues } = filtrerDonneesPourIa(seances);
  const seancesActives = semainePlan.seances.filter((s) => s.type !== 'repos');
  const seancesPrevues = seancesActives.length;
  const dureePrevueMin = seancesActives.reduce((acc, s) => acc + s.dureeMin, 0);

  let sortiesRealisees = 0;
  let dureeRealiseeS = 0;
  for (const seance of autorisees) {
    if (!lundiDe(seance.date) || seance.distanceM < 0 || seance.dureeS < 0) continue;
    if (seance.date >= semainePlan.debut && seance.date <= semainePlan.fin) {
      sortiesRealisees += 1;
      dureeRealiseeS += seance.dureeS;
    }
  }

  const dureeRealiseeMin = Math.round(dureeRealiseeS / 60);
  const tauxAdherencePourcent =
    seancesPrevues === 0 ? 100 : Math.min(100, Math.round((sortiesRealisees / seancesPrevues) * 100));

  return {
    numeroSemaine: semainePlan.numero,
    debut: semainePlan.debut,
    fin: semainePlan.fin,
    seancesPrevues,
    sortiesRealisees,
    dureePrevueMin,
    dureeRealiseeMin,
    tauxAdherencePourcent,
    ecartDureeMin: dureeRealiseeMin - dureePrevueMin,
    sortiesExclues: exclues,
  };
}
