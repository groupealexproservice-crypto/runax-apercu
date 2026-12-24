/**
 * Comparaison entre une séance prévue et ce qui a été enregistré le même jour. Une séance de course n'est réalisée que
 * par une course ; un jour de repos, toute activité se voit. Rien n'est inventé : sans sortie, le réalisé reste vide.
 */

import type { Locale } from '@/lib/i18n/locales';
import { courses, metresCourus, uneFois, type SortieCourable } from './comptage';

export interface SeancePrevue {
  date: string;
  type: string;
  dureeMin: number;
}

export interface SortieRealisee extends SortieCourable {
  date: string;
  dureeS: number;
  titre: string;
}

export type EtatComparaison = 'a-venir' | 'realisee' | 'non-realisee' | 'repos-respecte' | 'sortie-jour-repos';

export interface ComparaisonSeance {
  etat: EtatComparaison;
  dureeRealiseeS: number | null;
  /** Mètres courus ; null sans aucune course ce jour-là. */
  distanceRealiseeM: number | null;
  titres: string[];
}

export function comparerSeance(
  seance: SeancePrevue,
  sorties: readonly SortieRealisee[],
  aujourdhui: string,
): ComparaisonSeance {
  const activites = uneFois(sorties).filter((sortie) => sortie.date === seance.date);
  const courues = courses(activites);
  const duJour = seance.type === 'repos' ? activites : courues;
  const dureeRealiseeS = duJour.length === 0 ? null : duJour.reduce((somme, sortie) => somme + sortie.dureeS, 0);
  const distanceRealiseeM = courues.length === 0 ? null : metresCourus(courues);
  const titres = duJour.map((sortie) => sortie.titre);
  if (seance.type === 'repos') {
    return {
      etat: duJour.length === 0 ? 'repos-respecte' : 'sortie-jour-repos',
      dureeRealiseeS,
      distanceRealiseeM,
      titres,
    };
  }
  if (duJour.length > 0) {
    return { etat: 'realisee', dureeRealiseeS, distanceRealiseeM, titres };
  }
  return {
    etat: seance.date < aujourdhui ? 'non-realisee' : 'a-venir',
    dureeRealiseeS: null,
    distanceRealiseeM: null,
    titres: [],
  };
}

const LIBELLES_COMPARAISON: Record<Locale, Record<EtatComparaison, string>> = {
  fr: {
    'a-venir': 'À venir',
    realisee: 'Réalisée',
    'non-realisee': 'Aucune course enregistrée ce jour',
    'repos-respecte': 'Repos, aucune sortie ce jour',
    'sortie-jour-repos': 'Sortie enregistrée un jour de repos',
  },
  en: {
    'a-venir': 'Upcoming',
    realisee: 'Done',
    'non-realisee': 'No run logged that day',
    'repos-respecte': 'Rest, no run that day',
    'sortie-jour-repos': 'Run logged on a rest day',
  },
};

// La langue, celle de la page, n'a pas de valeur par défaut : un appel qui l'oublie ne compile pas.
export function libelleComparaison(etat: EtatComparaison, langue: Locale): string {
  return LIBELLES_COMPARAISON[langue][etat];
}
