/**
 * Adaptateurs de lecture. Ils n’altèrent pas les huit moteurs ni `lib/performance-lab/`.
 * La pile Lab reste appelable telle quelle ; l’adaptateur l’enveloppe et ajoute la lecture contrat.
 */

import type { InstantaneIntelligence } from '@/lib/intelligence/moteur';
import type { SemaineSuivie } from '@/lib/domain/fenetres';
import type { MoteursLab } from '@/lib/performance-lab/moteurs';
import {
  lireChargeFoster,
  lireVolumeCourse,
  METHODE_CHARGE_FOSTER,
  METHODE_VOLUME_COURSE,
  optionsCanoniques,
  retenirSeances,
} from './charge';
import { fenetreGlissante, type FenetreLecture, type LectureScientifique, SOURCES_VIDES } from './contrat';
import type { SeanceScientifique } from './seances';

export interface LecturesCanoniques {
  charge7: LectureScientifique;
  volume7: LectureScientifique;
}

/** Même méthode, mêmes filtres, quelle que soit la pile d’origine des séances. */
export function lireCanoniqueDepuisSeances(
  seances: readonly SeanceScientifique[],
  aujourdhui: string,
  pile: 'core' | 'intelligence' | 'performance-lab' | 'domaine' = 'core',
): LecturesCanoniques {
  const fenetre = fenetreGlissante(aujourdhui, 7);
  const options = optionsCanoniques(fenetre, pile);
  return {
    charge7: lireChargeFoster(seances, options),
    volume7: lireVolumeCourse(seances, options),
  };
}

export function adapterDepuisIntelligence(
  seances: readonly SeanceScientifique[],
  aujourdhui: string,
): LecturesCanoniques {
  return lireCanoniqueDepuisSeances(seances, aujourdhui, 'intelligence');
}

export function adapterDepuisLab(seances: readonly SeanceScientifique[], aujourdhui: string): LecturesCanoniques {
  return lireCanoniqueDepuisSeances(seances, aujourdhui, 'performance-lab');
}

export function adapterDepuisDomaine(seances: readonly SeanceScientifique[], aujourdhui: string): LecturesCanoniques {
  return lireCanoniqueDepuisSeances(seances, aujourdhui, 'domaine');
}

/**
 * Enveloppe native Intelligence. La valeur reste celle du moteur actuel.
 * L’état n’est `complete` que si le moteur a rendu un nombre ; l’absence reste `indisponible` ou `vide`.
 */
export function envelopperChargeIntelligence(
  instantane: InstantaneIntelligence,
  fenetre: FenetreLecture,
): LectureScientifique {
  const etat = instantane.charge7Etat;
  return {
    valeur: etat === 'vide' || etat === 'indisponible' ? null : instantane.charge7,
    etat,
    unite: 'points-foster',
    fenetre,
    sources: {
      ...SOURCES_VIDES,
      stravaExclues: instantane.stravaExclues,
    },
    methode: 'intelligence-chargeFenetre',
    provenance: { pile: 'intelligence', fonction: 'assemblerIntelligence.charge7' },
    connues: instantane.charge7Connues,
    inconnues: instantane.charge7Inconnues,
  };
}

/** Enveloppe native de la semaine domaine. La charge absente reste `null`, jamais un zéro inventé. */
export function envelopperSemaineDomaine(
  semaine: SemaineSuivie,
  journal: readonly SeanceScientifique[],
): LectureScientifique {
  const fenetre: FenetreLecture = {
    debutExclus: semaine.debutExclus,
    finIncluse: semaine.fin,
    fuseau: 'America/Montreal',
  };
  const provenance = { pile: 'domaine', fonction: 'semainesDe' } as const;
  const { sources } = retenirSeances(journal, {
    fenetre,
    coursesSeulement: false,
    exclureStrava: false,
    provenance,
  });
  return {
    valeur: semaine.chargeEtat === 'vide' || semaine.chargeEtat === 'indisponible' ? null : semaine.charge,
    etat: semaine.chargeEtat,
    unite: 'points-foster',
    fenetre,
    sources,
    methode: 'domaine-semainesDe-charge',
    provenance,
    connues: Math.max(0, semaine.seances - semaine.sansRpe),
    inconnues: semaine.sansRpe,
  };
}

export interface LabAdapte {
  /** Sortie historique inchangée. */
  moteurs: MoteursLab;
  charge7: LectureScientifique;
  volume7: LectureScientifique;
}

/** La pile Performance Lab reste derrière cet adaptateur compatible. */
export function adapterPerformanceLab(
  moteurs: MoteursLab,
  seances: readonly SeanceScientifique[],
  aujourdhui: string,
): LabAdapte {
  const lectures = adapterDepuisLab(seances, aujourdhui);
  return { moteurs, charge7: lectures.charge7, volume7: lectures.volume7 };
}

export { METHODE_CHARGE_FOSTER, METHODE_VOLUME_COURSE };
