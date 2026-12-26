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
  const vide = instantane.seances7 === 0;
  const etat = vide ? 'vide' : instantane.charge7 === null ? 'indisponible' : 'complete';
  return {
    valeur: vide || instantane.charge7 === null ? null : instantane.charge7,
    etat,
    unite: 'points-foster',
    fenetre,
    sources: {
      ...SOURCES_VIDES,
      stravaExclues: instantane.stravaExclues,
    },
    methode: 'intelligence-chargeFenetre',
    provenance: { pile: 'intelligence', fonction: 'assemblerIntelligence.charge7' },
    connues: instantane.charge7 === null ? 0 : instantane.seances7,
    inconnues: 0,
  };
}

/** Enveloppe native de la semaine domaine. Sur cette branche, `charge` reste un nombre, y compris après un `?? 0`. */
export function envelopperSemaineDomaine(semaine: SemaineSuivie): LectureScientifique {
  const fenetre: FenetreLecture = {
    debutExclus: semaine.debutExclus,
    finIncluse: semaine.fin,
    fuseau: 'America/Montreal',
  };
  const vide = semaine.seances === 0;
  return {
    valeur: vide ? null : semaine.charge,
    etat: vide ? 'vide' : semaine.sansRpe > 0 ? 'partielle' : 'complete',
    unite: 'points-foster',
    fenetre,
    sources: SOURCES_VIDES,
    methode: 'domaine-semainesDe-charge',
    provenance: { pile: 'domaine', fonction: 'semainesDe' },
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
