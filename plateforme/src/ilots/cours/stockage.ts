/** Progression dans les cours, gardée sur l'appareil sous une seule clé. Rien n'est envoyé. */
import { progressionVide, type ProgressionCours } from '@/domain/cours';

export const CLE_COURS = 'runax.cours';

export function lireProgressionCours(): ProgressionCours {
  try {
    const brut = localStorage.getItem(CLE_COURS);
    if (!brut) return progressionVide();
    const p = JSON.parse(brut) as Partial<ProgressionCours>;
    if (p.version !== 1 || typeof p.cours !== 'object' || p.cours === null)
      return progressionVide();
    return { version: 1, cours: p.cours, derniere: p.derniere ?? null };
  } catch {
    return progressionVide();
  }
}

export function ecrireProgressionCours(p: ProgressionCours): boolean {
  try {
    localStorage.setItem(CLE_COURS, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}
