/**
 * Consentements particuliers (conformité, C1), en plus de l'accord à la politique donné à l'inscription.
 *
 * - « sante » : garder la fréquence cardiaque (moyenne et maximale) des fichiers importés. Donnée de santé au sens du
 *   RGPD (article 9) et renseignement sensible au sens de la Loi 25 : accord exprès, distinct, libre et retirable.
 *   Sans cet accord, rien n'est gardé ; au retrait, les valeurs déjà gardées sont effacées.
 * - « avertissement-coaching » : l'athlète a lu l'avertissement de responsabilité avant d'accepter un coach.
 *
 * Chaque accord est horodaté et lié à la version du texte lu. Un nouveau texte (nouvelle version) demande un nouvel
 * accord. Fonctions pures.
 */

export const TYPES_CONSENTEMENT = ['sante', 'avertissement-coaching'] as const;
export type TypeConsentement = (typeof TYPES_CONSENTEMENT)[number];

export interface TexteConsentement {
  version: string;
  titre: string;
  /** Texte présenté avant l'accord, et repris dans l'export des données. */
  texte: string;
}

export const TEXTES_CONSENTEMENT: Readonly<Record<TypeConsentement, TexteConsentement>> = {
  sante: {
    version: '2026-12-13',
    titre: 'Fréquence cardiaque de mes sorties importées',
    texte:
      'J’accepte que BENEX ATHLETIC garde la fréquence cardiaque moyenne et maximale des fichiers que j’importe, pour l’afficher dans mon journal. Ce sont des données de santé : elles ne sont visibles que par moi. Ni les autres membres, ni les coachs, ni l’assistant ne les voient, et elles ne servent à aucune autre fin. Je peux retirer cet accord à tout moment : les valeurs déjà gardées sont alors effacées.',
  },
  'avertissement-coaching': {
    version: '2026-12-13',
    titre: 'Avertissement de responsabilité du coaching',
    texte:
      'Le coaching BENEX ATHLETIC est un accompagnement sportif. Il ne remplace ni un avis médical, ni un diagnostic, ni un traitement. Avant de commencer ou d’augmenter l’entraînement, en cas de douleur, de malaise, de maladie, de grossesse ou de blessure, je consulte un professionnel de la santé. Je reste seul juge de mon effort : j’adapte ou j’arrête une séance au moindre doute. Les allures et les plans proposés sont des repères, à valider avec mon coach.',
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
