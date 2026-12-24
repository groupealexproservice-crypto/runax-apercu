/**
 * F1 — Adaptateur de plan structuré (mode déterministe local, zéro coût API).
 *
 * Prend un `PlanGenere` d'exemple (`lib/domain/plan.ts`) et propose une adaptation prudente
 * de la semaine ciblée selon :
 * - les signaux de santé déclarés ou détectés (douleur, blessure, malaise, grossesse, maladie, fatigue),
 * - la tendance de charge (ex. hausse marquée),
 * - le taux de réalisation de la semaine précédente ou en cours.
 *
 * Règles d'or :
 * 1. Aucune augmentation automatique du volume ou de l'intensité par rapport au plan généré.
 * 2. Toute sortie reste marquée `exemple: true` et rappelle la validation par un entraîneur.
 * 3. Aucun avis médical : en cas de signal santé sensible, les séances intenses sont retirées
 *    et l'utilisateur est invité à consulter un professionnel de la santé.
 */

import { type PlanGenere, type SeancePlan, type SemainePlan, type TypeSeance } from '../plan';
import { type TendanceCharge } from './analyse-charge';
import {
  evaluerContexteSante,
  MENTION_EXEMPLE_COACH,
  type ContexteSanteDeclare,
  type EvaluationSante,
} from './garde-fous';

export type DecisionAdaptation =
  | 'maintien'
  | 'allegement_surcharge'
  | 'reprise_douce'
  | 'pause_prudence_sante';

export interface ContexteAdaptationPlan {
  /** Numéro de la semaine du plan à adapter (de 1 à `plan.semaines.length`). */
  numeroSemaine: number;
  /** Taux de réalisation de la semaine précédente ou en cours (0 à 100). */
  tauxAdherencePourcent?: number;
  /** Tendance de charge issue de `analyserTendancesCharge`. */
  tendanceCharge?: TendanceCharge;
  /** Signaux santé ou fatigue déclarés par la personne. */
  sante?: ContexteSanteDeclare;
}

export interface PropositionAdaptation {
  exemple: true;
  decision: DecisionAdaptation;
  numeroSemaine: number;
  semaineOriginale: SemainePlan;
  semaineProposee: SemainePlan;
  /** Facteur appliqué au volume (<= 1,0 : jamais d'augmentation automatique). */
  facteurVolume: number;
  motif: string;
  evaluationSante: EvaluationSante;
  mentionCoach: string;
  avertissementSante: string;
}

const SEANCES_INTENSES = new Set<TypeSeance>(['fractionne', 'seuil', 'cotes']);

function arrondir5Min(minutes: number): number {
  if (minutes <= 0) return 0;
  return Math.max(15, Math.round(minutes / 5) * 5);
}

function transformerSeance(
  seance: SeancePlan,
  facteur: number,
  retirerIntensite: boolean,
  convertirEnRepos: boolean,
): SeancePlan {
  if (seance.type === 'repos') return { ...seance };

  if (convertirEnRepos) {
    return {
      jour: seance.jour,
      type: 'repos',
      titre: 'Repos / prudence santé',
      dureeMin: 0,
      description:
        'Séance mise en pause par prudence. Consultez un professionnel de la santé avant de reprendre l’entraînement.',
    };
  }

  const dureeReduite = arrondir5Min(seance.dureeMin * facteur);
  const dureeBornee = Math.min(seance.dureeMin, dureeReduite);

  if (retirerIntensite && SEANCES_INTENSES.has(seance.type)) {
    return {
      jour: seance.jour,
      type: 'footing',
      titre: 'Footing facile (allégé)',
      dureeMin: dureeBornee,
      description:
        'Séance intense remplacée par une allure très facile et confortable, sans objectif de vitesse.',
    };
  }

  return {
    ...seance,
    dureeMin: dureeBornee,
  };
}

function recalculerSemaine(
  semaine: SemainePlan,
  facteur: number,
  retirerIntensite: boolean,
  convertirEnRepos: boolean,
  allegee: boolean,
): SemainePlan {
  const seances = semaine.seances.map((s) =>
    transformerSeance(s, facteur, retirerIntensite, convertirEnRepos),
  );
  const dureeTotaleMin = seances.reduce((acc, s) => acc + s.dureeMin, 0);
  return {
    ...semaine,
    allegee,
    dureeTotaleMin,
    seances,
  };
}

/**
 * Propose une adaptation prudente et déterministe d'une semaine d'un `PlanGenere`.
 * Lève une RangeError si `numeroSemaine` n'existe pas dans le plan.
 */
export function proposerAdaptationSemaine(
  plan: PlanGenere,
  contexte: ContexteAdaptationPlan,
): PropositionAdaptation {
  const semaineOriginale = plan.semaines.find((s) => s.numero === contexte.numeroSemaine);
  if (!semaineOriginale) {
    throw new RangeError(
      `Semaine ${contexte.numeroSemaine} introuvable dans ce plan (${plan.semaines.length} semaines).`,
    );
  }

  const evaluationSante = evaluerContexteSante(contexte.sante);
  const adherence =
    contexte.tauxAdherencePourcent !== undefined
      ? Math.min(100, Math.max(0, contexte.tauxAdherencePourcent))
      : 100;

  if (evaluationSante.alerteMedicale) {
    const semaineProposee = recalculerSemaine(semaineOriginale, 0, true, true, true);
    return {
      exemple: true,
      decision: 'pause_prudence_sante',
      numeroSemaine: semaineOriginale.numero,
      semaineOriginale,
      semaineProposee,
      facteurVolume: 0,
      motif:
        'Un signal de santé sensible a été relevé. Par prudence, toutes les séances sont mises en pause jusqu’à l’avis d’un professionnel de la santé.',
      evaluationSante,
      mentionCoach: MENTION_EXEMPLE_COACH,
      avertissementSante: evaluationSante.messagePrudence,
    };
  }

  if (contexte.tendanceCharge === 'hausse_marquee' || evaluationSante.fatigueSignalee) {
    const facteur = 0.75;
    const semaineProposee = recalculerSemaine(semaineOriginale, facteur, true, false, true);
    const raison =
      contexte.tendanceCharge === 'hausse_marquee' && evaluationSante.fatigueSignalee
        ? 'Une hausse marquée de charge et une fatigue ont été relevées.'
        : contexte.tendanceCharge === 'hausse_marquee'
          ? 'Une hausse marquée de la charge hebdomadaire a été relevée.'
          : 'Une fatigue a été signalée.';
    return {
      exemple: true,
      decision: 'allegement_surcharge',
      numeroSemaine: semaineOriginale.numero,
      semaineOriginale,
      semaineProposee,
      facteurVolume: facteur,
      motif: `${raison} Proposition d’allègement d’environ 25 % avec remplacement des séances intenses par du footing facile.`,
      evaluationSante,
      mentionCoach: MENTION_EXEMPLE_COACH,
      avertissementSante: evaluationSante.messagePrudence,
    };
  }

  if (adherence < 50 || contexte.tendanceCharge === 'reprise') {
    const facteur = 0.85;
    const semaineProposee = recalculerSemaine(semaineOriginale, facteur, true, false, true);
    return {
      exemple: true,
      decision: 'reprise_douce',
      numeroSemaine: semaineOriginale.numero,
      semaineOriginale,
      semaineProposee,
      facteurVolume: facteur,
      motif:
        adherence < 50
          ? `Adhérence récente faible (${adherence} %). Proposition d’une semaine de reprise douce (-15 %, sans intensité) pour éviter de rattraper le volume trop vite.`
          : 'Reprise après une période sans volume. Proposition d’une semaine progressive (-15 %, sans intensité).',
      evaluationSante,
      mentionCoach: MENTION_EXEMPLE_COACH,
      avertissementSante: evaluationSante.messagePrudence,
    };
  }

  return {
    exemple: true,
    decision: 'maintien',
    numeroSemaine: semaineOriginale.numero,
    semaineOriginale,
    semaineProposee: {
      ...semaineOriginale,
      seances: semaineOriginale.seances.map((s) => ({ ...s })),
    },
    facteurVolume: 1,
    motif:
      'Charge et régularité dans les repères prévus. Maintien de la semaine d’exemple sans modification.',
    evaluationSante,
    mentionCoach: MENTION_EXEMPLE_COACH,
    avertissementSante: evaluationSante.messagePrudence,
  };
}
