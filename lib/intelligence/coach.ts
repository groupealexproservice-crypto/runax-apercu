/**
 * BENEX AI Coach — réponses déterministes à partir des données autorisées.
 * Aucun modèle externe n'est appelé tant qu'aucun fournisseur n'est configuré.
 * Les données Strava, la fréquence cardiaque et les bilans sans accord n'entrent jamais ici.
 */

import type { Locale } from '@/lib/i18n/locales';
import type { InstantaneIntelligence } from './moteur';

export const QUESTION_MAX = 400;

export type IntentionCoach =
  'volume' | 'derniere' | 'prediction' | 'recuperation' | 'score' | 'risque' | 'plan' | 'sante' | 'inconnue';

export interface ReponseCoach {
  version: 1;
  intention: IntentionCoach;
  texte: string;
  sources: string[];
  fournisseur: 'regles';
  diagnostic: false;
}

const SANTE =
  /\b(douleur|blessure|blessé|blesse|maladie|diagnostic|médicament|medicament|injury|pain|diagnos|illness)\b/i;

export function intentionDe(question: string): IntentionCoach {
  const q = question.toLocaleLowerCase('fr-CA');
  if (SANTE.test(q)) return 'sante';
  if (/(chrono|pr[eé]di|race|10 ?km|marathon|semi)/.test(q)) return 'prediction';
  if (/(volume|kilom|km|semaine|week)/.test(q)) return 'volume';
  if (/(derni[eè]re|last run|derniere sortie)/.test(q)) return 'derniere';
  if (/(r[eé]cup|sommeil|fatigue|sleep|recover)/.test(q)) return 'recuperation';
  if (/(score|progression|indice)/.test(q)) return 'score';
  if (/(risque|signal|charge|risk)/.test(q)) return 'risque';
  if (/(plan|s[eé]ance|programme|workout)/.test(q)) return 'plan';
  return 'inconnue';
}

function km(metres: number, langue: Locale): string {
  const valeur = metres / 1000;
  return langue === 'en' ? `${valeur.toFixed(1)} km` : `${valeur.toFixed(1).replace('.', ',')} km`;
}

export function repondreCoach(question: string, instantane: InstantaneIntelligence, langue: Locale): ReponseCoach {
  const intention = intentionDe(question);
  const sources: string[] = ['journal'];
  const fr = langue !== 'en';

  if (intention === 'sante') {
    return {
      version: 1,
      intention,
      texte: fr
        ? 'Je ne pose aucun diagnostic. Si une douleur, une blessure ou un malaise vous inquiète, parlez-en à un professionnel de la santé. Je peux seulement relire votre journal d’entraînement.'
        : 'I do not make any diagnosis. If pain, an injury or feeling unwell worries you, speak with a health professional. I can only review your training log.',
      sources: [],
      fournisseur: 'regles',
      diagnostic: false,
    };
  }

  if (intention === 'volume') {
    sources.push('hub');
    return {
      version: 1,
      intention,
      texte: fr
        ? `Sur les 7 derniers jours, le journal autorisé compte ${km(instantane.metres7, langue)} en ${instantane.seances7} séance${instantane.seances7 > 1 ? 's' : ''}. Les sorties Strava ne sont pas utilisées.`
        : `Over the last 7 days, the authorized log counts ${km(instantane.metres7, langue)} in ${instantane.seances7} session${instantane.seances7 === 1 ? '' : 's'}. Strava activities are not used.`,
      sources,
      fournisseur: 'regles',
      diagnostic: false,
    };
  }

  if (intention === 'derniere') {
    if (!instantane.derniere) {
      return {
        version: 1,
        intention,
        texte: fr ? 'Aucune sortie autorisée n’est encore dans le journal.' : 'No authorized run is in the log yet.',
        sources,
        fournisseur: 'regles',
        diagnostic: false,
      };
    }
    return {
      version: 1,
      intention,
      texte: fr
        ? `Dernière sortie autorisée : ${instantane.derniere.date}, ${km(instantane.derniere.distanceM, langue)}.`
        : `Last authorized run: ${instantane.derniere.date}, ${km(instantane.derniere.distanceM, langue)}.`,
      sources,
      fournisseur: 'regles',
      diagnostic: false,
    };
  }

  if (intention === 'prediction') {
    sources.push('race');
    const p = instantane.prediction;
    if (p.estimeS === null || p.distanceCibleM === null || p.basS === null || p.hautS === null) {
      return {
        version: 1,
        intention,
        texte: fr
          ? 'Estimation indisponible : effort autorisé, distance cible ou fourchette manquante. Une estimation n’est pas une promesse de résultat.'
          : 'Estimate unavailable: authorized effort, target distance or range missing. An estimate is not a promised result.',
        sources,
        fournisseur: 'regles',
        diagnostic: false,
      };
    }
    return {
      version: 1,
      intention,
      texte: fr
        ? `Estimation pour ${Math.round(p.distanceCibleM / 1000)} km : ${p.estimeS} s, fourchette ${p.basS}–${p.hautS} s, confiance ${p.confiance}. Ce n’est pas un chrono garanti.`
        : `Estimate for ${Math.round(p.distanceCibleM / 1000)} km: ${p.estimeS} s, range ${p.basS}–${p.hautS} s, confidence ${p.confiance}. This is not a guaranteed time.`,
      sources,
      fournisseur: 'regles',
      diagnostic: false,
    };
  }

  if (intention === 'recuperation') {
    sources.push('recuperation');
    if (instantane.recuperation.valeur === null) {
      return {
        version: 1,
        intention,
        texte: fr
          ? 'L’indice de récupération n’est pas calculé : il faut l’accord de récupération et au moins un bilan. Ce n’est pas un avis médical.'
          : 'The recovery index is not calculated: recovery consent and at least one check-in are required. This is not medical advice.',
        sources,
        fournisseur: 'regles',
        diagnostic: false,
      };
    }
    return {
      version: 1,
      intention,
      texte: fr
        ? `Indice de récupération estimé : ${instantane.recuperation.valeur}/100, confiance ${instantane.recuperation.confiance}. Bilan du ${instantane.recuperation.dateBilan ?? 'jour non renseigné'} et charge récente si disponible : ce n’est ni une mesure physiologique du jour ni un avis médical.`
        : `Estimated recovery index: ${instantane.recuperation.valeur}/100, confidence ${instantane.recuperation.confiance}. Check-in dated ${instantane.recuperation.dateBilan ?? 'unknown'} and recent load when available: not a physiological measurement today or medical advice.`,
      sources,
      fournisseur: 'regles',
      diagnostic: false,
    };
  }

  if (intention === 'score') {
    sources.push('performance');
    if (instantane.score.valeur === null) {
      return {
        version: 1,
        intention,
        texte: fr
          ? 'Le score de progression est indisponible : journal trop court ou donnée manquante.'
          : 'The progress score is unavailable: log too short or missing data.',
        sources,
        fournisseur: 'regles',
        diagnostic: false,
      };
    }
    return {
      version: 1,
      intention,
      texte: fr
        ? `Score de progression estimé : ${instantane.score.valeur}/100. La pondération est documentée ; ce n’est pas une note médicale.`
        : `Estimated progress score: ${instantane.score.valeur}/100. The weighting is documented; this is not a medical grade.`,
      sources,
      fournisseur: 'regles',
      diagnostic: false,
    };
  }

  if (intention === 'risque') {
    sources.push('risque');
    if (instantane.signaux.length === 0) {
      return {
        version: 1,
        intention,
        texte: fr
          ? 'Aucun signal inhabituel n’est relevé. L’absence de signal n’est pas une assurance.'
          : 'No unusual signal is flagged. The absence of a signal is not a guarantee.',
        sources,
        fournisseur: 'regles',
        diagnostic: false,
      };
    }
    return {
      version: 1,
      intention,
      texte: instantane.signaux.map((s) => (fr ? s.texte : s.texteEn)).join(' '),
      sources,
      fournisseur: 'regles',
      diagnostic: false,
    };
  }

  if (intention === 'plan') {
    sources.push('adaptatif');
    return {
      version: 1,
      intention,
      texte: fr ? instantane.adaptation.texte : instantane.adaptation.texteEn,
      sources,
      fournisseur: 'regles',
      diagnostic: false,
    };
  }

  return {
    version: 1,
    intention: 'inconnue',
    texte: fr
      ? 'Je peux parler du volume, de la dernière sortie, d’une estimation de chrono, de la récupération, du score, des signaux de charge ou du plan. Je n’utilise ni Strava, ni la fréquence cardiaque.'
      : 'I can talk about volume, the last run, a time estimate, recovery, the score, load signals or the plan. I use neither Strava nor heart rate.',
    sources: [],
    fournisseur: 'regles',
    diagnostic: false,
  };
}

/** Fournisseur réellement actif. Sans clé, le moteur de règles reste le seul chemin. */
export function fournisseurCoach(env: Record<string, string | undefined> = process.env): {
  id: 'regles';
  externeDemande: boolean;
  externePret: false;
} {
  const demande = (env.RUNAX_IA_FOURNISSEUR ?? '').trim() !== '';
  return { id: 'regles', externeDemande: demande, externePret: false };
}
