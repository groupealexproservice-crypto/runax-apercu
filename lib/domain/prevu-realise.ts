/**
 * Comparaison entre une séance prévue et les sorties réellement enregistrées le même jour.
 * Aucune séance n'est inventée : sans sortie ce jour-là, le réalisé reste vide.
 */

import type { Locale } from '@/lib/i18n/locales';

export interface SeancePrevue {
  date: string;
  type: string;
  dureeMin: number;
}

export interface SortieRealisee {
  date: string;
  distanceM: number;
  dureeS: number;
  titre: string;
}

export type EtatComparaison = 'a-venir' | 'realisee' | 'non-realisee' | 'repos-respecte' | 'sortie-jour-repos';

export interface ComparaisonSeance {
  etat: EtatComparaison;
  dureeRealiseeS: number | null;
  distanceRealiseeM: number | null;
  titres: string[];
}

export function comparerSeance(
  seance: SeancePrevue,
  sorties: readonly SortieRealisee[],
  aujourdhui: string,
): ComparaisonSeance {
  const duJour = sorties.filter((sortie) => sortie.date === seance.date);
  const dureeRealiseeS = duJour.length === 0 ? null : duJour.reduce((somme, sortie) => somme + sortie.dureeS, 0);
  const distanceRealiseeM = duJour.length === 0 ? null : duJour.reduce((somme, sortie) => somme + sortie.distanceM, 0);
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
    'non-realisee': 'Aucune sortie enregistrée ce jour',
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
