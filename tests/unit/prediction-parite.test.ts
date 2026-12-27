import { describe, expect, it } from 'vitest';
import {
  choisirEffortPrediction,
  effortPredictionValide,
  predireCourseIntelligence,
  type EffortSource,
} from '@/lib/intelligence/prediction-course';
import { predireCourse } from '@/lib/performance-lab/prediction';

const JOUR = '2026-12-25';
const EFFORT = { distanceM: 10_000, dureeS: 2400, date: '2026-12-11' };

function sansMetadonnees(p: ReturnType<typeof predireCourse>) {
  return {
    estimeS: p.estimeS,
    basS: p.basS,
    hautS: p.hautS,
    confiance: p.confiance,
    nature: p.nature,
  };
}

describe('parité du prédicteur Riegel Intelligence et Lab', () => {
  it('même effort récent, interruption inconnue : estimation 2 400 s et confiance moyenne dans les deux lectures', () => {
    const attendue = { estimeS: 2400, basS: 2328, hautS: 2472, confiance: 'moyenne', nature: 'estimation' };
    expect(sansMetadonnees(predireCourse(EFFORT, 10_000, JOUR))).toEqual(attendue);
    expect(sansMetadonnees(predireCourseIntelligence(EFFORT, 10_000, JOUR))).toEqual(attendue);
  });

  it('effort de plus de 90 jours : fourchette illustrative à 8 % et confiance moyenne, même lecture', () => {
    const ancien = { ...EFFORT, date: '2026-09-01' };
    const attendue = { estimeS: 2400, basS: 2208, hautS: 2592, confiance: 'moyenne', nature: 'estimation' };
    expect(sansMetadonnees(predireCourse(ancien, 10_000, JOUR))).toEqual(attendue);
    expect(sansMetadonnees(predireCourseIntelligence(ancien, 10_000, JOUR))).toEqual(attendue);
  });

  it('contexte égal et explicite : même confiance, source et limites; aucun jour inventé', () => {
    for (const joursSansSeance of [0, 3, 14, null, -1, Number.NaN]) {
      const options = { joursSansSeance, source: 'test-valide' as const };
      const intel = predireCourseIntelligence(EFFORT, 10_000, JOUR, options);
      const lab = predireCourse(EFFORT, 10_000, JOUR, options);
      expect(lab).toEqual(intel);
      expect(intel.confiance).toBe(joursSansSeance === 0 || joursSansSeance === 3 ? 'elevee' : 'moyenne');
      expect(intel.source).toBe('test-valide');
      expect(intel.nature).toBe('estimation');
      expect(intel.diagnostic).toBe(false);
    }
  });

  it('refuse en lecture directe la provenance inéligible, date future/invalide, distance/durée invalides et allure impossible', () => {
    const invalides: EffortSource[] = [
      { ...EFFORT, origine: 'strava' },
      { ...EFFORT, doublonDe: 'autre' },
      { ...EFFORT, sport: 'marche' },
      { ...EFFORT, date: '2026-12-26' },
      { ...EFFORT, date: '2026-02-30' },
      { ...EFFORT, date: 'invalide' },
      { ...EFFORT, distanceM: 1000 },
      { ...EFFORT, distanceM: Number.NaN },
      { ...EFFORT, dureeS: Number.POSITIVE_INFINITY },
      { ...EFFORT, dureeS: Number.NaN },
      { ...EFFORT, dureeS: 0 },
      { ...EFFORT, dureeS: 100 },
    ];
    for (const effort of invalides) {
      expect(effortPredictionValide(effort, JOUR)).toBe(false);
      expect(choisirEffortPrediction([effort], [], JOUR)).toBeNull();
      for (const p of [predireCourse(effort, 10_000, JOUR), predireCourseIntelligence(effort, 10_000, JOUR)]) {
        expect(p.estimeS).toBeNull();
        expect(p.basS).toBeNull();
        expect(p.hautS).toBeNull();
        expect(p.confiance).toBe('insuffisante');
      }
    }
  });

  it('cible absente, non finie ou calcul non représentable : pas de zéro ou infini inventé', () => {
    for (const cible of [
      null,
      0,
      -1,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.MAX_VALUE,
      1e-100,
      Number.MIN_VALUE,
    ]) {
      for (const p of [predireCourse(EFFORT, cible, JOUR), predireCourseIntelligence(EFFORT, cible, JOUR)]) {
        expect(p.estimeS).toBeNull();
        expect(p.basS).toBeNull();
        expect(p.hautS).toBeNull();
        expect(p.confiance).toBe('insuffisante');
      }
    }
  });

  it('dénivelé connu ou extrapolation longue : confiance non élevée; aucune correction du dénivelé inventée', () => {
    const options = { joursSansSeance: 2 };
    const cote = { ...EFFORT, deniveleM: 50 };
    const plat = predireCourseIntelligence(EFFORT, 10_000, JOUR, options);
    const lab = predireCourse(cote, 10_000, JOUR, options);
    expect(lab).toEqual(predireCourseIntelligence(cote, 10_000, JOUR, options));
    expect(lab.estimeS).toBe(plat.estimeS);
    expect(lab.confiance).toBe('moyenne');
    expect(lab.hypotheses).toContain('Il n’est pas intégré au calcul');
    expect(predireCourse(EFFORT, 42_195, JOUR, options).confiance).toBe('moyenne');
  });
});
