/**
 * Plans enregistrés dans Mon espace.
 *
 * Un plan enregistré est un instantané : il ne change pas si le générateur évolue, et il n'est jamais
 * présenté comme un plan validé par un entraîneur. Son contenu est toujours généré par le serveur, à partir
 * de paramètres vérifiés : le navigateur ne fournit jamais les séances. Le plan et son titre sont gardés en français ;
 * « Mes plans » les montre dans la langue de la page (planDansLaLangue). Les messages de la vérification suivent aussi
 * la langue de la page.
 */

import { defaultLocale, type Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { seancesPlacees } from './calendrier-plan';
import type { SeanceTouchee } from './entrainement-fusion';
import {
  OBJECTIFS,
  genererPlan,
  libelleObjectif,
  validerParametres,
  type Discipline,
  type Jour,
  type Niveau,
  type ParametresPlan,
  type PlanGenere,
} from './plan';

/** Nombre maximal de plans enregistrés par compte. Au-delà, la personne supprime un plan avant d'en ajouter un. */
export const LIMITE_PLANS_PAR_COMPTE = 10;

const DISCIPLINES: readonly Discipline[] = ['piste', 'route', 'trail'];
const NIVEAUX: readonly Niveau[] = ['debutant', 'intermediaire', 'avance'];

export interface PlanEnregistre {
  id: string;
  /** Horodatage ISO 8601 en UTC. */
  creeLe: string;
  titre: string;
  plan: PlanGenere;
}

/** Version d'un plan. Un plan enregistré avant les versions vaut 1. */
export function versionDuPlan(plan: Pick<PlanGenere, 'version'>): number {
  return Number.isSafeInteger(plan.version) && (plan.version ?? 0) > 0 ? (plan.version as number) : 1;
}

/**
 * Ce que la page montrait : la version du plan et la proposition en attente. Renvoyé avec chaque geste sur les allures ;
 * différent de l'état gardé, le geste est refusé : personne ne décide de ce qu'il n'a pas vu.
 */
export function repereDuPlan(plan: Pick<PlanGenere, 'version' | 'proposition'>): string {
  return `${versionDuPlan(plan)}.${plan.proposition?.id ?? ''}`;
}

/** Ce qu'une proposition d'écart devient : l'athlète décide, le coach la remplace, ou le plan change avant la réponse. */
export const STATUTS_AJUSTEMENT = ['proposee', 'acceptee', 'refusee', 'remplacee', 'perimee'] as const;
export type StatutAjustement = (typeof STATUTS_AJUSTEMENT)[number];

/** Ce qui empêche d'accepter un écart : la clé de son explication (messages/*.json, « plan.sessions »). */
export type EmpechementAllure = 'noReason' | 'ended' | 'tooFast' | 'noneAhead' | 'alertAthlete';

/** L'écart qui attend la réponse de l'athlète, avec ce qu'il changerait. */
export interface EcartEnAttente {
  deltaSecKm: number;
  /** Null : proposition d'avant les raisons, ou compte du coach supprimé. */
  raison: string | null;
  coachPseudo: string | null;
  creeLe: string;
  seances: SeanceTouchee[];
  empechement: EmpechementAllure | null;
}

/** Un écart de l'historique d'un plan. */
export interface EcartPasse {
  id: string;
  statut: Exclude<StatutAjustement, 'proposee'>;
  deltaSecKm: number;
  raison: string | null;
  coachPseudo: string | null;
  proposeeLe: string;
  decideeLe: string;
  /** Version du plan après la décision, si l'écart a été accepté. */
  versionApres: number | null;
  seances: SeanceTouchee[];
  annuleeLe: string | null;
  versionRetour: number | null;
  /** Dernier écart encore en vigueur : le retour est possible, ou ce qui l'empêche. Null pour les autres. */
  retour: 'possible' | 'undoNone' | 'alertAthlete' | null;
}

/** Les allures d'un plan, vues par l'athlète. */
export interface AlluresDuPlan {
  planId: string;
  /** Repère à renvoyer avec une décision ou un retour. */
  vu: string;
  proposition: EcartEnAttente | null;
  /** Du plus récent au plus ancien. */
  historique: EcartPasse[];
}

/** Un écart tel que le coach qui l'a proposé le relit. */
export interface EcartDuCoach {
  id: string;
  statut: StatutAjustement;
  deltaSecKm: number;
  raison: string | null;
  proposeeLe: string;
  decideeLe: string | null;
  annuleeLe: string | null;
}

/** Un plan lu par le coach du suivi, avec les écarts proposés pendant ce suivi. */
export interface PlanPourCoach extends PlanEnregistre {
  ecarts: EcartDuCoach[];
}

/** Titre lisible, construit à partir des paramètres vérifiés, dans une langue (français par défaut). */
export function titreDuPlan(parametres: ParametresPlan, langue: Locale = defaultLocale): string {
  const trouve = OBJECTIFS.find((o) => o.id === parametres.objectif);
  const objectif = trouve ? libelleObjectif(trouve, langue) : parametres.objectif;
  const { semaines } = parametres;
  const jours = parametres.joursDisponibles.length;
  // Au moins 4 semaines et 2 jours (LIMITES_PLAN) : toujours au pluriel.
  return langue === 'en'
    ? `${objectif} · ${semaines} weeks · ${jours} days per week`
    : `${objectif} · ${semaines} semaines · ${jours} jours par semaine`;
}

/** Mention ajoutée au titre d'une copie, une fois par copie (« … (copie) (copie) » pour la copie d'une copie). */
export const MENTION_COPIE: Record<Locale, string> = { fr: ' (copie)', en: ' (copy)' };

/** Plan enregistré tel qu'il est montré dans une langue. */
export interface PlanMontre {
  titre: string;
  plan: PlanGenere;
  /** Langue du titre et des séances : celle de la page, ou le français de l'instantané. */
  langue: Locale;
}

/**
 * Forme canonique d'une valeur JSON : clés triées, champs indéfinis retirés. Deux plans au même contenu sont égaux,
 * quel que soit l'ordre où leurs champs ont été écrits.
 */
function canonique(valeur: unknown): string {
  return JSON.stringify(valeur, (_cle, v: unknown) =>
    v !== null && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : v,
  );
}

/** Ce que la personne ou son coach ajoutent après l'enregistrement : le générateur ne l'écrit pas. */
const AJOUTS_AU_PLAN = ['version', 'seancesStructurees', 'proposition', 'debut'] as const;

function sansAjouts(plan: PlanGenere): PlanGenere {
  const genere = { ...plan };
  for (const cle of AJOUTS_AU_PLAN) delete genere[cle];
  return genere;
}

/**
 * Plan enregistré montré dans la langue de la page. Le plan est gardé en français, tel que généré à l'enregistrement :
 * un instantané. Dans une autre langue, il est régénéré à partir de ses paramètres, seulement si le générateur
 * d'aujourd'hui redonne exactement cet instantané en français et si le titre est celui de ces paramètres (suivi des
 * mentions « (copie) ») : la traduction montre alors le même plan, séance pour séance. La version, les séances à
 * répétitions, la proposition d'allure et la date de début ne viennent pas du générateur : elles sont ignorées par la
 * comparaison et gardées. Sinon (le générateur a changé depuis l'enregistrement), l'instantané est montré tel quel, en français.
 */
export function planDansLaLangue(enregistre: PlanEnregistre, langue: Locale): PlanMontre {
  const telQuel: PlanMontre = { titre: enregistre.titre, plan: enregistre.plan, langue: defaultLocale };
  if (langue === defaultLocale) return telQuel;
  const { parametres } = enregistre.plan;
  try {
    const base = titreDuPlan(parametres);
    if (!enregistre.titre.startsWith(base)) return telQuel;
    const mentions = enregistre.titre.slice(base.length);
    const copies = mentions.length / MENTION_COPIE.fr.length;
    if (!Number.isInteger(copies) || mentions !== MENTION_COPIE.fr.repeat(copies)) return telQuel;
    if (canonique(genererPlan(parametres)) !== canonique(sansAjouts(enregistre.plan))) return telQuel;
    return {
      titre: titreDuPlan(parametres, langue) + MENTION_COPIE[langue].repeat(copies),
      plan: { ...enregistre.plan, ...genererPlan(parametres, langue) },
      langue,
    };
  } catch {
    // Paramètres que le générateur d'aujourd'hui refuse : l'instantané reste le seul plan.
    return telQuel;
  }
}

/** Séances du jour des plans placés au calendrier, dans la langue de la page quand le plan peut s'y écrire. */
export function seancesDuJour(plans: readonly PlanEnregistre[], aujourdhui: string, langue: Locale) {
  return plans.flatMap((enregistre) => {
    const { titre, plan, langue: ecriteEn } = planDansLaLangue(enregistre, langue);
    const seance = seancesPlacees(plan).find(({ date }) => date === aujourdhui);
    return seance ? [{ id: enregistre.id, titre, langue: ecriteEn, seance }] : [];
  });
}

/** Champs bruts d'un formulaire, avant vérification. */
export interface ChampsPlan {
  discipline: string;
  objectif: string;
  niveau: string;
  semaines: string;
  joursDisponibles: string[];
  sortieLongueJour: string;
  dureeDepartMin: string;
}

export type ResultatParametres = { parametres: ParametresPlan } | { erreur: string };

/** Un jour de la semaine, de 0 à 6. Un champ vide ou hors de cet intervalle n'est pas un jour. */
function jourValide(texte: string): Jour | null {
  if (texte.trim() === '') return null;
  const valeur = Number(texte);
  return Number.isInteger(valeur) && valeur >= 0 && valeur <= 6 ? (valeur as Jour) : null;
}

/**
 * Lit les champs d'un formulaire et renvoie des paramètres vérifiés, ou le premier problème rencontré.
 * La sortie longue et la durée de départ sont facultatives : un champ vide ne les renseigne pas.
 * Les bornes de la durée et de la durée du plan sont celles du générateur (`validerParametres`). Les messages sont
 * dans la langue demandée (français par défaut).
 */
export function parametresDepuisChamps(champs: ChampsPlan, langue: Locale = defaultLocale): ResultatParametres {
  const t = getT(langue);
  const discipline = DISCIPLINES.find((d) => d === champs.discipline);
  if (!discipline) return { erreur: t('plan.errors.discipline') };
  const niveau = NIVEAUX.find((n) => n === champs.niveau);
  if (!niveau) return { erreur: t('plan.errors.level') };
  if (champs.semaines.trim() === '' || !Number.isInteger(Number(champs.semaines))) {
    return { erreur: t('plan.errors.weeksInteger') };
  }

  const jours: Jour[] = [];
  for (const texte of champs.joursDisponibles) {
    const jour = jourValide(texte);
    if (jour === null) return { erreur: t('plan.errors.day') };
    if (!jours.includes(jour)) jours.push(jour);
  }
  jours.sort((a, b) => a - b);

  const parametres: ParametresPlan = {
    discipline,
    objectif: champs.objectif,
    niveau,
    semaines: Number(champs.semaines),
    joursDisponibles: jours,
  };

  if (champs.sortieLongueJour.trim() !== '') {
    const longue = jourValide(champs.sortieLongueJour);
    if (longue === null) return { erreur: t('plan.errors.longRunDay') };
    parametres.sortieLongueJour = longue;
  }
  if (champs.dureeDepartMin.trim() !== '') {
    const duree = Number(champs.dureeDepartMin);
    if (!Number.isInteger(duree)) {
      return { erreur: t('plan.errors.firstWeekInteger') };
    }
    parametres.dureeDepartMin = duree;
  }

  const probleme = validerParametres(parametres, langue);
  if (probleme) return { erreur: probleme };
  return { parametres };
}
