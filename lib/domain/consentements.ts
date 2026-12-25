/**
 * Consentements particuliers (conformité, C1), en plus de l'accord à la politique donné à l'inscription.
 *
 * - « sante » : garder la fréquence cardiaque (moyenne et maximale) des fichiers importés. Donnée de santé au sens du
 *   RGPD (article 9) et renseignement sensible au sens de la Loi 25 : accord exprès, distinct, libre et retirable.
 *   Sans cet accord, rien n'est gardé ; au retrait, les valeurs déjà gardées sont effacées.
 * - « avertissement-coaching » : l'athlète a lu l'avertissement de responsabilité avant d'accepter un coach.
 * - « recuperation » (migration 0019) : garder les bilans de récupération (fatigue, sommeil, note) et calculer des
 *   alertes de santé, tirées de ces bilans ou de mots comme « douleur » dans les notes d'une sortie. Donnée de santé,
 *   comme la fréquence cardiaque : sans cet accord, aucun bilan n'est gardé et aucune de ces alertes n'est calculée ; au
 *   retrait, les bilans, ces alertes et les messages automatiques qui les citent sont effacés. Le coach ne voit que la
 *   durée moyenne du sommeil et les alertes.
 * - « performance-lab » (migration 0026) : garder des mesures physiologiques, et lire la fréquence cardiaque des sorties
 *   pour les comparer. Donnée de santé : sans cet accord, aucune mesure n'est gardée et aucune comparaison ne lit la
 *   fréquence cardiaque ; au retrait, les mesures et les rapports qui en reprennent sont effacés.
 *
 * Chaque accord est horodaté et lié à la version du texte lu, et à sa langue. Un nouveau texte (nouvelle version)
 * demande un nouvel accord. Fonctions pures.
 *
 * Chaque texte existe en français et en anglais, sous une même version : la personne accepte le texte dans la langue
 * de la page, et cette langue est enregistrée avec l'accord (preuve de ce qui a été lu, RGPD article 7.1). Un texte déjà
 * présenté ne change plus, dans aucune langue : le corriger demande une nouvelle version, donc un nouvel accord de
 * toutes les personnes concernées. Le texte anglais n'est présenté que si l'anglais est servi (RUNAX_LANGUES) ; il
 * reprend mot pour mot la traduction du registre des traitements (docs/juridique), à relire par le juriste.
 */

import { MARQUE } from '@/lib/ecosysteme/marque';
import type { Locale } from '@/lib/i18n/locales';

export const TYPES_CONSENTEMENT = ['sante', 'avertissement-coaching', 'recuperation', 'performance-lab'] as const;
export type TypeConsentement = (typeof TYPES_CONSENTEMENT)[number];

export interface TexteLu {
  titre: string;
  /** Texte présenté avant l'accord, et repris dans l'export des données. */
  texte: string;
}

export interface TexteConsentement {
  /** Version commune aux deux langues. */
  version: string;
  textes: Readonly<Record<Locale, TexteLu>>;
}

export const TEXTES_CONSENTEMENT: Readonly<Record<TypeConsentement, TexteConsentement>> = {
  sante: {
    version: '2026-12-22',
    textes: {
      fr: {
        titre: 'Fréquence cardiaque de mes sorties importées',
        texte: `J’accepte que ${MARQUE} garde la fréquence cardiaque moyenne et maximale des fichiers que j’importe, pour l’afficher dans mon journal. Ce sont des données de santé : elles ne sont visibles que par moi. Ni les autres membres, ni les coachs, ni l’assistant ne les voient, et elles ne servent à aucune autre fin. Je peux retirer cet accord à tout moment : les valeurs déjà gardées sont alors effacées.`,
      },
      en: {
        titre: 'Heart rate of my imported activities',
        texte: `I agree that ${MARQUE} keeps the average and maximum heart rate of the files I import, to show it in my log. This is health data: it is visible only to me. Neither other members, nor coaches, nor the assistant see it, and it serves no other purpose. I can withdraw this consent at any time: the values already kept are then erased.`,
      },
    },
  },
  'avertissement-coaching': {
    version: '2026-12-22',
    textes: {
      fr: {
        titre: 'Avertissement de responsabilité du coaching',
        texte: `Le coaching ${MARQUE} est un accompagnement sportif. Il ne remplace ni un avis médical, ni un diagnostic, ni un traitement. Avant de commencer ou d’augmenter l’entraînement, en cas de douleur, de malaise, de maladie, de grossesse ou de blessure, je consulte un professionnel de la santé. Je reste seul juge de mon effort : j’adapte ou j’arrête une séance au moindre doute. Les allures et les plans proposés sont des repères, à valider avec mon coach.`,
      },
      en: {
        titre: 'Coaching liability notice',
        texte: `${MARQUE} coaching is sports guidance. It replaces neither medical advice, nor a diagnosis, nor a treatment. Before starting or increasing training, in case of pain, feeling unwell, illness, pregnancy or injury, I see a health professional. I remain the judge of my effort: I adapt or stop a session at the slightest doubt. The paces and plans proposed are benchmarks, to be validated with my coach.`,
      },
    },
  },
  recuperation: {
    version: '2026-12-24',
    textes: {
      fr: {
        titre: 'Bilans de récupération et alertes de santé',
        texte: `J’accepte que ${MARQUE} garde mes bilans de récupération (fatigue, durée et qualité du sommeil, note) et en tire des alertes de santé, avec mes séances et avec des mots comme « douleur » ou « blessure » dans le ressenti ou les notes de mes sorties. Ce sont des données de santé. Si un coach me suit, il en voit seulement la durée moyenne de mon sommeil et ces alertes, jamais mes réponses ni mes notes. Quand il confirme une alerte, un message automatique la cite dans notre conversation, que l’équipe peut aussi ouvrir. Ni les autres membres ni l’assistant ne les voient, et elles ne servent à aucune autre fin. Ces alertes ne sont pas un diagnostic. Je peux retirer cet accord à tout moment : mes bilans, ces alertes et les messages automatiques qui les citent sont alors effacés.`,
      },
      en: {
        titre: 'Recovery check-ins and health alerts',
        texte: `I agree that ${MARQUE} keeps my recovery check-ins (fatigue, sleep duration and quality, note) and derives health alerts from them, together with my sessions and with French words such as “douleur” (pain) or “blessure” (injury) in the “How it felt” or “Notes” fields of my runs. This is health data. If a coach follows me, all they see of it is my average sleep duration and these alerts, never my answers or my notes. When they confirm an alert, an automatic message quotes it in our conversation, which the team can also open. Neither other members nor the assistant see them, and they serve no other purpose. These alerts are not a diagnosis. I can withdraw this consent at any time: my check-ins, these alerts and the automatic messages that mention them are then erased.`,
      },
    },
  },
  'performance-lab': {
    version: '2026-12-25',
    textes: {
      fr: {
        titre: 'Mesures physiologiques du Performance Lab',
        texte: `J’accepte que ${MARQUE} garde les mesures physiologiques que j’enregistre (fréquences cardiaques, seuils, VO₂ max, vitesse, sudation) et lise la fréquence cardiaque gardée avec mes sorties, pour les montrer dans mon Performance Lab, les comparer dans le temps et les reprendre dans mes rapports. Ce sont des données de santé : elles ne sont visibles que par moi. Leur valeur et mes notes sont chiffrées dans la base. Ni les autres membres, ni les coachs, ni les marques partenaires, ni l’assistant ne les voient, et elles ne servent à aucune autre fin. Elles ne sont pas un diagnostic. Je peux retirer cet accord à tout moment : mes mesures, et les rapports qui en reprennent, sont alors effacés.`,
      },
      en: {
        titre: 'Physiological measurements in the Performance Lab',
        texte: `I agree that ${MARQUE} keeps the physiological measurements I record (heart rates, thresholds, VO₂ max, speed, sweating) and reads the heart rate kept with my activities, to show them in my Performance Lab, compare them over time and include them in my reports. This is health data: it is visible only to me. Their value and my notes are encrypted in the database. Neither other members, nor coaches, nor partner brands, nor the assistant see them, and they serve no other purpose. They are not a diagnosis. I can withdraw this consent at any time: my measurements, and the reports that include them, are then erased.`,
      },
    },
  },
};

export interface Consentement {
  type: TypeConsentement;
  version: string;
  accordeLe: string;
  retireLe: string | null;
}

/** Accord en cours pour ce type, à la version actuelle du texte ; null s'il n'y en a pas. */
export function accordEnCours<T extends Consentement>(consentements: readonly T[], type: TypeConsentement): T | null {
  const version = TEXTES_CONSENTEMENT[type].version;
  return consentements.find((c) => c.type === type && c.retireLe === null && c.version === version) ?? null;
}

/** Fréquence cardiaque gardée seulement si elle est plausible (en battements par minute). */
export const FC_MIN = 25;
export const FC_MAX = 250;

export function frequenceGardable(valeur: number | null | undefined): number | null {
  if (valeur === null || valeur === undefined || !Number.isFinite(valeur)) return null;
  const arrondie = Math.round(valeur);
  return arrondie >= FC_MIN && arrondie <= FC_MAX ? arrondie : null;
}

/** Accord actif pour ce type, quelle que soit la version du texte lu ; null s'il n'y en a pas. */
export function accordActif<T extends Consentement>(consentements: readonly T[], type: TypeConsentement): T | null {
  return consentements.find((c) => c.type === type && c.retireLe === null) ?? null;
}

export interface Frequences {
  fcMoyenne: number | null;
  fcMax: number | null;
}

/** Fréquences gardables d'un fichier : chacune plausible, et la maximale jamais sous la moyenne (sinon aucune). */
export function frequencesGardables(
  fcMoyenne: number | null | undefined,
  fcMax: number | null | undefined,
): Frequences {
  const moyenne = frequenceGardable(fcMoyenne);
  const max = frequenceGardable(fcMax);
  if (moyenne !== null && max !== null && max < moyenne) return { fcMoyenne: null, fcMax: null };
  return { fcMoyenne: moyenne, fcMax: max };
}
