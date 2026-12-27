/**
 * BENEX AI Coach — réponses déterministes à partir des données autorisées.
 * Aucun modèle externe n'est appelé tant qu'aucun fournisseur n'est configuré.
 * Les données Strava, la fréquence cardiaque et les bilans sans accord n'entrent jamais ici.
 */

import { formaterKm } from '@/lib/domain/formats';
import { formaterTemps } from '@/lib/domain/temps';
import type { Locale } from '@/lib/i18n/locales';
import { libelleConfiance } from '@/lib/science/libelles';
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

/**
 * Mots de santé, sans accents, au début d'un mot : pluriels, accords et formes voisines compris. Dans le doute, le coach
 * renvoie vers un professionnel plutôt que de répondre sur l'entraînement. Une liste de mots reste incomplète : une
 * tournure absente reçoit encore une réponse d'entraînement. Elle ne remplace ni l'avertissement affiché ni un humain.
 */
const SANTE = new RegExp(
  '(?<![a-z])(?:' +
    [
      'douleur|douloureu|bless(?:e|ure)|malad|malaise|vertige|etourdi|evanou|enceinte|grossesse|fievre|grippe',
      'medic|diagnos|tendinit|fractur|entorse|palpitation|infecti|chirurg|operation|poitrine',
      '(?:ai|as|a|fait|font|faire|avoir) (?:tres |trop |si |un peu |encore |toujours )?mal(?! dormi)(?![a-z])',
      'injur|hurt|sick|dizz|faint|fever|sprain|sore(?![a-z])|pregnan|illness|surger|chest',
      '(?:pains?|painful|aches?|aching|ill)(?![a-z])',
      'crampe|enfle|gonfle|periostit|foulure|asthm|respirer|essouffl|engourd|saign|convuls',
      '(?:gene|sang)(?![a-z])|swollen|swelling|numb(?![a-z])|breathe|bleed|cramp',
    ].join('|') +
    ')',
);

/** Sans accents ni majuscules, apostrophes droites : les mêmes mots se reconnaissent, quel que soit le clavier. */
function plier(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/’/g, "'")
    .toLowerCase();
}

export function intentionDe(question: string): IntentionCoach {
  const q = plier(question);
  if (SANTE.test(q)) return 'sante';
  if (/(chrono|predi|race|10 ?km|marathon|semi)/.test(q)) return 'prediction';
  if (/(volume|kilom|km|semaine|week)/.test(q)) return 'volume';
  if (/(derniere|last run)/.test(q)) return 'derniere';
  if (/(recup|sommeil|dormi|fatigue|sleep|recover)/.test(q)) return 'recuperation';
  if (/(score|progression|indice)/.test(q)) return 'score';
  if (/(risque|signal|charge|risk)/.test(q)) return 'risque';
  if (/(plan|seance|programme|workout)/.test(q)) return 'plan';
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
        ? `Estimation pour ${formaterKm(p.distanceCibleM, langue)} km : ${formaterTemps(p.estimeS)}, fourchette ${formaterTemps(p.basS)} à ${formaterTemps(p.hautS)}, confiance ${libelleConfiance(p.confiance, langue)}. Ce n’est pas un chrono garanti.`
        : `Estimate for ${formaterKm(p.distanceCibleM, langue)} km: ${formaterTemps(p.estimeS)}, range ${formaterTemps(p.basS)} to ${formaterTemps(p.hautS)}, confidence ${libelleConfiance(p.confiance, langue)}. This is not a guaranteed time.`,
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
        ? `Indice de récupération estimé : ${instantane.recuperation.valeur}/100, confiance ${libelleConfiance(instantane.recuperation.confiance, langue)}. Bilan du ${instantane.recuperation.dateBilan ?? 'jour non renseigné'} et charge récente si disponible : ce n’est ni une mesure physiologique du jour ni un avis médical.`
        : `Estimated recovery index: ${instantane.recuperation.valeur}/100, confidence ${libelleConfiance(instantane.recuperation.confiance, langue)}. Check-in dated ${instantane.recuperation.dateBilan ?? 'unknown'} and recent load when available: not a physiological measurement today or medical advice.`,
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
