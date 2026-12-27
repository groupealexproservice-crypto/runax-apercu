/**
 * Indice estimatif de récupération, à partir des bilans déclarés seulement.
 * Référence personnelle. Pas de fréquence cardiaque, pas de variabilité : ces mesures ne sont pas inventées.
 * Ce n’est pas un avis médical.
 */

import type { BilanRecuperation } from '@/lib/domain/recuperation';
import type { FicheMoteur } from './contrat';

export interface IndiceRecuperation extends FicheMoteur {
  id: 'recovery-index';
  indice: number | null;
  confiance: 'insuffisante' | 'moyenne';
  reference: 'personnelle';
  bilansUtilises: number;
  diagnostic: false;
  absents: readonly string[];
}

const ABSENTS = ['frequence-cardiaque-repos', 'variabilite-cardiaque'] as const;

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

/** Fatigue déclarée de 1 à 5. L’indice monte quand la fatigue récente est sous la moyenne personnelle. */
export function indiceRecuperation(
  bilans: readonly BilanRecuperation[],
  aujourdhui: string,
  accord = true,
): IndiceRecuperation {
  if (!accord) {
    return {
      id: 'recovery-index',
      version: 1,
      etat: 'insuffisant',
      termine: false,
      indice: null,
      confiance: 'insuffisante',
      reference: 'personnelle',
      bilansUtilises: 0,
      diagnostic: false,
      absents: ABSENTS,
    };
  }
  const fenetre = bilans.filter((bilan) => dansFenetre(bilan.date, aujourdhui, 28) && fatigueValide(bilan.fatigue));
  const base: IndiceRecuperation = {
    id: 'recovery-index',
    version: 1,
    etat: 'insuffisant',
    termine: false,
    indice: null,
    confiance: 'insuffisante',
    reference: 'personnelle',
    bilansUtilises: fenetre.length,
    diagnostic: false,
    absents: ABSENTS,
  };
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
