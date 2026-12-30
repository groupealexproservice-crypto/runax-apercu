/**
 * Générateur de plan : fonction pure, testée, séparée de l'interface.
 * Ce sont des EXEMPLES de structure : chaque plan affiché porte la mention « Exemple »
 * et doit être validé par un entraîneur avant usage. Aucune allure cible n'est calculée ici.
 * Les textes (objectifs, jours, séances, messages de la validation) existent en français et en anglais ; le
 * français est la langue par défaut : un plan enregistré est gardé en français, et « Mes plans », dans Mon espace, le
 * montre dans la langue de la page (planDansLaLangue, lib/domain/plans-enregistres.ts). Les messages de la validation
 * sont dans messages/*.json (« plan.errors »).
 */

import { defaultLocale, type Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';

export type Discipline = 'piste' | 'route' | 'trail';
export type Niveau = 'debutant' | 'intermediaire' | 'avance';
/** 0 = lundi … 6 = dimanche. */
export type Jour = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type TypeSeance = 'footing' | 'fractionne' | 'seuil' | 'cotes' | 'sortie-longue' | 'repos';

export interface ObjectifPlan {
  id: string;
  label: string;
  /** Nom anglais (« 1,500 m », « Half marathon »). */
  labelEn: string;
  discipline: Discipline;
}

export const OBJECTIFS: readonly ObjectifPlan[] = [
  { id: '800m', label: '800 m', labelEn: '800 m', discipline: 'piste' },
  { id: '1500m', label: '1 500 m', labelEn: '1,500 m', discipline: 'piste' },
  { id: '3000m', label: '3 000 m', labelEn: '3,000 m', discipline: 'piste' },
  { id: '3000m-steeple', label: '3 000 m steeple', labelEn: '3,000 m steeplechase', discipline: 'piste' },
  { id: '5000m', label: '5 000 m', labelEn: '5,000 m', discipline: 'piste' },
  { id: '10000m', label: '10 000 m', labelEn: '10,000 m', discipline: 'piste' },
  { id: '5km', label: '5 km', labelEn: '5 km', discipline: 'route' },
  { id: '10km', label: '10 km', labelEn: '10 km', discipline: 'route' },
  { id: 'semi', label: 'Semi-marathon', labelEn: 'Half marathon', discipline: 'route' },
  { id: 'marathon', label: 'Marathon', labelEn: 'Marathon', discipline: 'route' },
  { id: 'trail', label: 'Trail', labelEn: 'Trail', discipline: 'trail' },
  { id: 'ultra-trail', label: 'Ultra-trail', labelEn: 'Ultra trail', discipline: 'trail' },
];

/** Nom de l'objectif dans une langue. */
export function libelleObjectif(objectif: ObjectifPlan, langue: Locale = defaultLocale): string {
  return langue === 'en' ? objectif.labelEn : objectif.label;
}

export interface ParametresPlan {
  discipline: Discipline;
  objectif: string;
  niveau: Niveau;
  semaines: number;
  /** Jours disponibles, de 0 (lundi) à 6 (dimanche). */
  joursDisponibles: Jour[];
  /** Jour de la sortie longue ; s'il n'est pas dans les jours disponibles, le dernier jour est retenu. */
  sortieLongueJour?: Jour;
  /** Durée visée pour la semaine de départ (minutes). */
  dureeDepartMin?: number;
}

export interface SeancePlan {
  jour: Jour;
  type: TypeSeance;
  titre: string;
  dureeMin: number;
  description: string;
}

export interface SemainePlan {
  numero: number;
  phase: 'base' | 'developpement' | 'affutage';
  allegee: boolean;
  dureeTotaleMin: number;
  seances: SeancePlan[];
}

export interface PlanGenere {
  exemple: true;
  parametres: ParametresPlan;
  semaines: SemainePlan[];
  /** Version du plan pour une proposition d’allure. Absente sur un plan enregistré avant cette règle : elle vaut 1. */
  version?: number;
  /** Séances à répétitions, ajoutées par l’athlète. Les séances d’exemple restent inchangées. */
  seancesStructurees?: import('./entrainement-fusion').SeanceFusion[];
  /**
   * Proposition d’écart d’allure en attente de la décision de l’athlète. Sa raison est gardée à part, sous son
   * identifiant (ajustements_allure). Sans identifiant, elle date d’avant cette règle : elle ne peut qu’être refusée.
   */
  proposition?: {
    id?: string;
    affectationId?: string;
    coachId: string;
    deltaSecKm: number;
    version: number;
    statut: 'proposee';
    creeLe: string;
  } | null;
  /** Lundi de la première semaine (AAAA-MM-JJ), quand la personne a placé ce plan dans son calendrier. */
  debut?: string;
}

/** Bornes des paramètres. La durée de départ est la durée visée pour la première semaine, en minutes. */
export const LIMITES_PLAN = {
  semainesMin: 4,
  semainesMax: 24,
  joursMin: 2,
  joursMax: 6,
  dureeDepartMin: 60,
  dureeDepartMax: 600,
} as const;

/** Noms des jours, indexés de 0 (lundi) à 6 (dimanche). */
export const NOMS_JOURS: readonly [string, string, string, string, string, string, string] = [
  'Lundi',
  'Mardi',
  'Mercredi',
  'Jeudi',
  'Vendredi',
  'Samedi',
  'Dimanche',
];

const NOMS_JOURS_EN: readonly [string, string, string, string, string, string, string] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

/** Nom d'un jour dans une langue. */
export function nomJour(jour: Jour, langue: Locale = defaultLocale): string {
  return (langue === 'en' ? NOMS_JOURS_EN : NOMS_JOURS)[jour];
}

const TITRES: Record<Locale, Record<TypeSeance, string>> = {
  fr: {
    footing: 'Footing facile',
    fractionne: 'Fractionné',
    seuil: 'Seuil',
    cotes: 'Côtes',
    'sortie-longue': 'Sortie longue',
    repos: 'Repos',
  },
  en: {
    footing: 'Easy run',
    fractionne: 'Intervals',
    seuil: 'Threshold',
    cotes: 'Hills',
    'sortie-longue': 'Long run',
    repos: 'Rest',
  },
};

const DESCRIPTIONS_FR: Record<TypeSeance, string> = {
  footing: 'Allure de conversation. Le volume de base, sans effort forcé.',
  fractionne:
    'Répétitions courtes et rapides avec récupération complète. Échauffement et retour au calme obligatoires.',
  seuil: 'Effort soutenu, difficile mais contrôlé. Vous pouvez dire quelques mots, pas une phrase entière.',
  cotes: 'Montées courtes et fortes, redescente lente. Priorité à la technique de course.',
  'sortie-longue': "Endurance à allure facile. Pas d'objectif de vitesse : le but est de tenir la durée.",
  repos: 'Repos complet ou mobilité douce. Le corps se reconstruit pendant les jours de repos.',
};

const DESCRIPTIONS: Record<Locale, Record<TypeSeance, string>> = {
  fr: DESCRIPTIONS_FR,
  en: {
    footing: 'Conversational pace. Your base volume, without forcing the effort.',
    fractionne: 'Short, fast repeats with full recovery. Warm-up and cool-down required.',
    seuil: 'Sustained effort, hard but controlled. You can say a few words, not a full sentence.',
    cotes: 'Short, strong climbs, slow descent. Running form comes first.',
    'sortie-longue': 'Endurance at an easy pace. No speed goal: the aim is to keep going for the whole duration.',
    repos: 'Full rest or gentle mobility. The body rebuilds on rest days.',
  },
};

/** Premier problème des paramètres, dans la langue demandée (français par défaut), ou null. */
export function validerParametres(p: ParametresPlan, langue: Locale = defaultLocale): string | null {
  const t = getT(langue);
  if (!Number.isInteger(p.semaines) || p.semaines < LIMITES_PLAN.semainesMin || p.semaines > LIMITES_PLAN.semainesMax) {
    return t('plan.errors.weeks', { min: LIMITES_PLAN.semainesMin, max: LIMITES_PLAN.semainesMax });
  }
  const jours = [...new Set(p.joursDisponibles)];
  if (jours.length < LIMITES_PLAN.joursMin || jours.length > LIMITES_PLAN.joursMax) {
    return t('plan.errors.days', { min: LIMITES_PLAN.joursMin, max: LIMITES_PLAN.joursMax });
  }
  if (!OBJECTIFS.some((o) => o.id === p.objectif && o.discipline === p.discipline)) {
    return t('plan.errors.goal');
  }
  const duree = p.dureeDepartMin;
  if (
    duree !== undefined &&
    (!Number.isInteger(duree) || duree < LIMITES_PLAN.dureeDepartMin || duree > LIMITES_PLAN.dureeDepartMax)
  ) {
    return t('plan.errors.firstWeek', { min: LIMITES_PLAN.dureeDepartMin, max: LIMITES_PLAN.dureeDepartMax });
  }
  return null;
}

/** Un facteur de volume par semaine : progression de 8 % par semaine de charge, une semaine allégée sur quatre. */
function facteurVolume(indexSemaine: number, total: number): { facteur: number; allegee: boolean } {
  const allegee = (indexSemaine + 1) % 4 === 0 || (total >= 6 && indexSemaine === total - 1);
  const charge = Math.pow(1.08, indexSemaine - Math.floor((indexSemaine + 1) / 4));
  return { facteur: allegee ? 0.7 : charge, allegee };
}

function phaseDe(indexSemaine: number, total: number): SemainePlan['phase'] {
  const ratio = (indexSemaine + 1) / total;
  if (ratio > 0.8) return 'affutage';
  if (ratio > 0.4) return 'developpement';
  return 'base';
}

/** Choisit le jour de la séance clé : pas adjacent à la sortie longue si le calendrier le permet. */
function choisirJourClé(jours: Jour[], longue: Jour): Jour | null {
  const candidats = jours.filter((j) => j !== longue && Math.abs(j - longue) > 1);
  if (candidats.length > 0) return candidats[0] ?? null;
  const restants = jours.filter((j) => j !== longue);
  return restants[0] ?? null;
}

/**
 * Jour de la sortie longue : celui choisi s'il fait partie des jours disponibles (le lundi, jour 0, compris), sinon le
 * dernier jour disponible. Le générateur et la liste du formulaire suivent cette règle : le jour affiché est celui du
 * plan.
 */
export function jourDeSortieLongue(jours: readonly Jour[], choisi: Jour | undefined): Jour | undefined {
  if (choisi !== undefined && jours.includes(choisi)) return choisi;
  const tries = [...jours].sort((a, b) => a - b);
  return tries[tries.length - 1];
}

/**
 * Génère le plan d'exemple. Titres et descriptions des séances dans la langue demandée : le générateur suit la page ; un
 * plan enregistré est généré et gardé en français (lib/domain/plans-enregistres.ts).
 */
export function genererPlan(p: ParametresPlan, langue: Locale = defaultLocale): PlanGenere {
  const erreur = validerParametres(p, langue);
  const titres = TITRES[langue];
  const descriptions = DESCRIPTIONS[langue];
  if (erreur) throw new RangeError(erreur);

  const jours = [...new Set(p.joursDisponibles)].sort((a, b) => a - b) as Jour[];
  // Au moins deux jours disponibles (validerParametres) : la sortie longue a toujours un jour.
  const longue = jourDeSortieLongue(jours, p.sortieLongueJour) as Jour;
  const cle = choisirJourClé(jours, longue);
  const base = p.dureeDepartMin ?? 60;
  const niveauFacteur = p.niveau === 'debutant' ? 0.85 : p.niveau === 'avance' ? 1.15 : 1;
  const typeCle: TypeSeance = p.discipline === 'trail' ? 'cotes' : p.discipline === 'piste' ? 'fractionne' : 'seuil';

  const semaines: SemainePlan[] = [];
  for (let i = 0; i < p.semaines; i++) {
    const { facteur, allegee } = facteurVolume(i, p.semaines);
    const volume = Math.round(base * niveauFacteur * facteur);
    const seances: SeancePlan[] = jours.map((jour) => {
      if (jour === longue) {
        const dureeMin = Math.round(volume * 0.35);
        return {
          jour,
          type: 'sortie-longue',
          titre: titres['sortie-longue'],
          dureeMin,
          description: descriptions['sortie-longue'],
        };
      }
      if (cle !== null && jour === cle && !allegee) {
        const dureeMin = Math.round(volume * 0.2);
        return { jour, type: typeCle, titre: titres[typeCle], dureeMin, description: descriptions[typeCle] };
      }
      const restantes = jours.length - 1 - (cle !== null && !allegee ? 1 : 0);
      const dureeMin = Math.max(20, Math.round((volume * (allegee ? 0.65 : 0.45)) / Math.max(1, restantes)));
      const type: TypeSeance = 'footing';
      return { jour, type, titre: titres[type], dureeMin, description: descriptions[type] };
    });
    semaines.push({
      numero: i + 1,
      phase: phaseDe(i, p.semaines),
      allegee,
      dureeTotaleMin: seances.reduce((t, s) => t + s.dureeMin, 0),
      seances,
    });
  }
  return { exemple: true, parametres: { ...p, joursDisponibles: jours, sortieLongueJour: longue }, semaines };
}

/** Deux séances dures (fractionné, seuil, côtes, sortie longue) ne se suivent jamais dans une semaine. */
export function seancesDuresAdjacentes(plan: PlanGenere): number {
  let compte = 0;
  for (const semaine of plan.semaines) {
    const dures = semaine.seances.filter((s) => s.type !== 'footing');
    for (const s of dures) {
      if (dures.some((autre) => autre !== s && Math.abs(autre.jour - s.jour) === 1)) compte++;
    }
  }
  return compte;
}
