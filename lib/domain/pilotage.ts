/**
 * Poste de pilotage, phase 1 : uniquement des sommes sur les séances notées.
 * Aucune séance manquante n'est inventée. Aucun programme n'est modifié ici.
 */

import { defaultLocale, type Locale } from '@/lib/i18n/locales';
import { accorder, type Formes } from '@/lib/i18n/remplir';
import { alertesFatigue, chargeSeance, type SeanceCharge } from './charge';
import { uneFois } from './comptage';
import { ajouterJoursIso } from './validation';

export const SEANCES_RPE_MIN = 2;
export const RPE_JOUR_ELEVE = 7;
export const JOURS_RPE_CONSECUTIFS = 3;
export const MOTS_ESCALADE = ['douleur', 'blessure', 'tendinite', 'epuise'] as const;

export const CODES_ALERTE = [
  'charge-hausse',
  'rpe-eleve',
  'rpe-consecutif',
  'silence',
  'mots-cles',
  'fatigue-elevee',
  'sommeil-bas',
  'surcharge-combinee',
  'fatigue-persistante',
] as const;
export type CodeAlerte = (typeof CODES_ALERTE)[number];

/**
 * Alertes de santé : elles viennent des bilans de récupération, ou de mots comme « douleur » dans les notes. Elles ne se
 * calculent et ne se gardent qu'avec l'accord « recuperation » (lib/domain/consentements.ts). Les autres viennent des
 * séances notées : durée, effort ressenti, jours sans séance.
 */
export const CODES_ALERTE_SANTE: readonly CodeAlerte[] = [
  'mots-cles',
  'fatigue-elevee',
  'sommeil-bas',
  'surcharge-combinee',
  'fatigue-persistante',
];

export const STATUTS_ALERTE = [
  'detectee',
  'a_valider_coach',
  'validee_envoyee',
  'ajustee_envoyee',
  'ignoree',
  'validee',
  'ajustee',
] as const;
export type StatutAlerte = (typeof STATUTS_ALERTE)[number];

export const STATUTS_ALERTE_OUVERTS: readonly StatutAlerte[] = ['detectee', 'a_valider_coach'];
export const DECISIONS_COACH = ['validee_envoyee', 'ajustee_envoyee', 'ignoree', 'validee', 'ajustee'] as const;
export type DecisionCoach = (typeof DECISIONS_COACH)[number];

export interface SeancePilotage extends SeanceCharge {
  ressenti: string;
  notes: string;
}

export interface SyntheseHebdo {
  fin: string;
  seancesRpe: number;
  charge: number;
  suffisant: boolean;
}

export interface SignalPilotage {
  code: CodeAlerte;
  detail: string;
  /** Les mots de douleur passent tout de suite devant le coach. */
  immediat: boolean;
}

function plier(texte: string): string {
  return texte.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

function dansFenetre(date: string, aujourdhui: string): boolean {
  return date > ajouterJoursIso(aujourdhui, -7) && date <= aujourdhui;
}

/** Synthèse des 7 derniers jours. Moins de deux efforts notés : rien n'est estimé. */
export function syntheseHebdo(seances: readonly SeancePilotage[], aujourdhui: string): SyntheseHebdo {
  const recentes = uneFois(seances).filter((seance) => dansFenetre(seance.date, aujourdhui) && seance.rpe !== null);
  const charge = recentes.reduce((total, seance) => total + (chargeSeance(seance.rpe, seance.dureeS) ?? 0), 0);
  return {
    fin: aujourdhui,
    seancesRpe: recentes.length,
    charge: recentes.length >= SEANCES_RPE_MIN ? charge : 0,
    suffisant: recentes.length >= SEANCES_RPE_MIN,
  };
}

function joursConsecutifs(dates: readonly string[]): boolean {
  const uniques = [...new Set(dates)].sort();
  let suite = 1;
  for (let index = 1; index < uniques.length; index += 1) {
    const precedent = uniques[index - 1];
    const courant = uniques[index];
    if (!precedent || !courant) continue;
    suite = ajouterJoursIso(precedent, 1) === courant ? suite + 1 : 1;
    if (suite >= JOURS_RPE_CONSECUTIFS) return true;
  }
  return false;
}

/**
 * Signaux à faire valider par un coach. `programmePublie` vient d'un programme réellement publié.
 * Les séances d'origine Strava ne sont pas passées ici : le coach ne les voit pas.
 */
export function signauxDeSuivi(
  seances: readonly SeancePilotage[],
  aujourdhui: string,
  programmePublie: boolean,
): SignalPilotage[] {
  const recentes = uneFois(seances).filter((seance) => dansFenetre(seance.date, aujourdhui));
  // La hausse compare les 7 jours aux 7 précédents : alertesFatigue a besoin des deux fenêtres.
  const signaux: SignalPilotage[] = alertesFatigue(seances, aujourdhui).map((alerte) => ({
    code: alerte.code,
    detail: alerte.message,
    immediat: false,
  }));

  const joursEleves = recentes
    .filter((seance) => seance.rpe !== null && seance.rpe >= RPE_JOUR_ELEVE)
    .map((s) => s.date);
  if (joursConsecutifs(joursEleves)) {
    signaux.push({
      code: 'rpe-consecutif',
      detail: `${JOURS_RPE_CONSECUTIFS} jours de suite avec un effort ressenti ${RPE_JOUR_ELEVE} ou plus.`,
      immediat: false,
    });
  }

  if (programmePublie && recentes.length === 0) {
    signaux.push({
      code: 'silence',
      detail: 'Aucune séance sur 7 jours alors qu’un programme est publié.',
      immediat: false,
    });
  }

  const textes = recentes.map((seance) => plier(`${seance.ressenti} ${seance.notes}`));
  const trouves = MOTS_ESCALADE.filter((mot) => textes.some((texte) => texte.includes(mot)));
  if (trouves.length > 0) {
    signaux.push({
      code: 'mots-cles',
      detail: 'Le ressenti ou les notes citent une douleur, une blessure, une tendinite ou un épuisement.',
      immediat: true,
    });
  }

  return signaux;
}

/**
 * Statut d'une nouvelle alerte : à valider par le coach seulement si un coach suit la personne ; sinon détectée, et
 * visible d'elle seule. Une alerte urgente (rouge) n'y change rien : sans coach, personne ne pourrait la valider.
 */
export function statutInitial(coachActif: boolean): StatutAlerte {
  return coachActif ? 'a_valider_coach' : 'detectee';
}

/**
 * Alertes dans les autres langues. Le détail gardé avec une alerte est en français, avec ses chiffres du jour ; une
 * page en anglais décrit la règle qui l'a ouverte.
 */
const ALERTES_EN: Record<CodeAlerte, string> = {
  'charge-hausse': 'The load of the last 7 days is well above the load of the 7 days before.',
  'rpe-eleve': 'At least 2 sessions with a perceived effort of 8 or more in 7 days.',
  'rpe-consecutif': `${JOURS_RPE_CONSECUTIFS} days in a row with a perceived effort of ${RPE_JOUR_ELEVE} or more.`,
  silence: 'No session in 7 days while a program is published.',
  'mots-cles': 'The notes mention pain, an injury, tendinitis or exhaustion.',
  'fatigue-elevee': 'High fatigue in the check-ins entered.',
  'sommeil-bas': 'Short sleep in the check-ins entered.',
  'surcharge-combinee': 'High load and low recovery over 7 days.',
  'fatigue-persistante': 'Persistent fatigue in the check-ins entered.',
};

export function libelleAlerte(alerte: { code: CodeAlerte; detail: string }, langue: Locale): string {
  return langue === defaultLocale ? alerte.detail : ALERTES_EN[alerte.code];
}

/** Motifs pour ignorer une alerte : la valeur gardée est le texte français. */
const MOTIFS_IGNORE_EN: Record<string, string> = {
  'Déjà vu avec l’athlète': 'Already discussed with the athlete',
  'Hors sujet': 'Not relevant',
  'Données insuffisantes': 'Not enough data',
};
export const MOTIFS_IGNORE: readonly string[] = Object.keys(MOTIFS_IGNORE_EN);

export function libelleMotifIgnore(motif: string, langue: Locale): string {
  return langue === defaultLocale ? motif : (MOTIFS_IGNORE_EN[motif] ?? motif);
}

/** Délai d'un rappel de saisie, en jours. */
export const LIMITES_RAPPEL = { min: 1, max: 14 } as const;

const MOTIF_RAPPEL: Readonly<Record<Locale, Formes>> = {
  fr: { un: 'Aucune séance notée depuis {n} jour.', plusieurs: 'Aucune séance notée depuis {n} jours.' },
  en: { un: 'No session logged for {n} day.', plusieurs: 'No session logged for {n} days.' },
};

/** Motif d'un rappel de saisie. Il est gardé en français avec le rappel. */
export function motifRappel(jours: number, langue: Locale = defaultLocale): string {
  return accorder(MOTIF_RAPPEL[langue], jours, langue);
}

/** Motif gardé d'un rappel, redit dans la langue de la page. */
export function libelleRappel(motif: string, langue: Locale): string {
  const jours = /^Aucune séance notée depuis (\d+) jours?\.$/.exec(motif)?.[1];
  return jours === undefined ? motif : motifRappel(Number(jours), langue);
}

/** Au-delà, une alerte que personne n'a traitée ne retient plus rien : sans coach, aucune décision ne la ferme. */
export const JOURS_ALERTE_EN_ATTENTE = 14;

/** Une alerte récente attend encore une décision : ni effort maximal, ni allure plus rapide d'ici là. */
export function alerteEnAttente(
  alertes: readonly { statut: StatutAlerte; fenetreFin: string }[],
  aujourdhui: string,
): boolean {
  const depuis = ajouterJoursIso(aujourdhui, -JOURS_ALERTE_EN_ATTENTE);
  return alertes.some(({ statut, fenetreFin }) => alerteOuverte(statut) && fenetreFin > depuis);
}

export function alerteOuverte(statut: StatutAlerte): boolean {
  return STATUTS_ALERTE_OUVERTS.includes(statut);
}

export function decisionCoach(valeur: string): DecisionCoach | null {
  return (DECISIONS_COACH as readonly string[]).includes(valeur) ? (valeur as DecisionCoach) : null;
}
