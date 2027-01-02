/**
 * Indice de fatigue déclarée, à partir des bilans déclarés seulement.
 * Ce n’est pas l’indice composite du dernier bilan (`lib/intelligence/recovery-index.ts`).
 * Référence personnelle. Pas de fréquence cardiaque, pas de variabilité : ces mesures ne sont pas inventées.
 * Ce n’est pas un avis médical. L’entraînement adaptatif ne lit pas cet indice.
 * Choix de source canonique : en attente de validation par une personne qualifiée.
 * Les coefficients (échelle 1-5, facteur 10, fenêtre 28 jours, 3 bilans) sont des choix d’ingénierie.
 */

import type { BilanRecuperation } from '@/lib/domain/recuperation';
import type { FicheMoteur } from './contrat';
import { STATUT_VALIDATION_RECUPERATION } from './recovery-index';

export const CONCEPT_FATIGUE_DECLAREE = {
  concept: 'fatigue-declaree',
  appellation: 'Indice de fatigue déclarée',
  finalite:
    'Lire la fatigue déclarée des trois bilans les plus récents, sur une fenêtre de 28 jours, par rapport à la moyenne personnelle.',
  interpretation:
    'Un indice plus élevé signifie une fatigue récente plus basse sur l’échelle 1-5, ajustée à la moyenne personnelle. Ce n’est pas l’indice composite du dernier bilan, qui lit aussi le sommeil, la qualité de sommeil et la charge.',
  statutValidation: STATUT_VALIDATION_RECUPERATION,
} as const;

export interface IndiceRecuperation extends FicheMoteur {
  id: 'recovery-index';
  concept: typeof CONCEPT_FATIGUE_DECLAREE.concept;
  appellation: typeof CONCEPT_FATIGUE_DECLAREE.appellation;
  finalite: typeof CONCEPT_FATIGUE_DECLAREE.finalite;
  interpretation: typeof CONCEPT_FATIGUE_DECLAREE.interpretation;
  statutValidation: typeof STATUT_VALIDATION_RECUPERATION;
  indice: number | null;
  confiance: 'insuffisante' | 'moyenne';
  reference: 'personnelle';
  bilansUtilises: number;
  diagnostic: false;
  absents: readonly string[];
}

const ABSENTS = ['frequence-cardiaque-repos', 'variabilite-cardiaque', 'sommeil', 'qualite-sommeil'] as const;

function dansFenetre(date: string, aujourdhui: string, jours: number): boolean {
  const fin = Date.parse(`${aujourdhui}T00:00:00.000Z`);
  const jour = Date.parse(`${date}T00:00:00.000Z`);
  if (!Number.isFinite(fin) || !Number.isFinite(jour)) return false;
  const ecart = Math.round((fin - jour) / 86_400_000);
  return ecart >= 0 && ecart < jours;
}

function fatigueValide(valeur: number | null): valeur is number {
  return valeur !== null && Number.isFinite(valeur) && valeur >= 1 && valeur <= 5;
}

function ficheBase(bilansUtilises: number): IndiceRecuperation {
  return {
    id: 'recovery-index',
    version: 1,
    etat: 'insuffisant',
    termine: false,
    ...CONCEPT_FATIGUE_DECLAREE,
    indice: null,
    confiance: 'insuffisante',
    reference: 'personnelle',
    bilansUtilises,
    diagnostic: false,
    absents: ABSENTS,
  };
}

/** Fatigue déclarée de 1 à 5. L’indice monte quand la fatigue récente est sous la moyenne personnelle. */
export function indiceRecuperation(
  bilans: readonly BilanRecuperation[],
  aujourdhui: string,
  accord = true,
): IndiceRecuperation {
  if (!accord) return ficheBase(0);
  const fenetre = bilans.filter((bilan) => dansFenetre(bilan.date, aujourdhui, 28) && fatigueValide(bilan.fatigue));
  const base = ficheBase(fenetre.length);
  if (fenetre.length < 3) return base;

  const fatigues = fenetre.map((bilan) => bilan.fatigue).filter(fatigueValide);
  const moyenne = fatigues.reduce((somme, fatigue) => somme + fatigue, 0) / fatigues.length;
  const recents = [...fenetre].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const fatiguesRecentes = recents.map((bilan) => bilan.fatigue).filter(fatigueValide);
  const fatigueRecente = fatiguesRecentes.reduce((somme, fatigue) => somme + fatigue, 0) / fatiguesRecentes.length;
  const brut = 100 - ((fatigueRecente - 1) / 4) * 100;
  const ajuste = brut + (moyenne - fatigueRecente) * 10;
  const indice = Math.max(0, Math.min(100, Math.round(ajuste)));
  return {
    ...base,
    etat: 'incomplet',
    indice,
    confiance: fenetre.length >= 7 ? 'moyenne' : 'insuffisante',
  };
}
