import { describe, expect, it } from 'vitest';
import { assemblerAthleteNumerique } from '@/lib/intelligence/athlete-numerique';
import { selectionEffortPrediction, type TestCourse } from '@/lib/intelligence/prediction-course';
import { assemblerMoteurs } from '@/lib/performance-lab/moteurs';

const JOUR = '2026-12-26';
const FUTUR = '2026-12-28';
const ANCIEN: TestCourse = {
  date: '2026-12-16',
  protocole: '10km',
  distanceM: 10_000,
  dureeS: 2700,
  valideHumain: true,
};
const ESSAI_FUTUR = { ...ANCIEN, date: FUTUR, dureeS: 2400 };
const CONFLIT_FUTUR = { ...ESSAI_FUTUR, dureeS: 2500 };

/** Même filtre de sélection que le service Lab, puis les deux assemblages scientifiques réels. */
function lire(tests: TestCourse[], aujourdhui: string) {
  const { choix, conflit } = selectionEffortPrediction([], tests, aujourdhui);
  const intelligence = assemblerAthleteNumerique({
    aujourdhui,
    discipline: null,
    objectif: null,
    versionProfil: null,
    seances: [],
    tests,
  });
  const lab = assemblerMoteurs({
    aujourdhui,
    effort: choix?.effort ?? null,
    sourcePrediction: choix?.source,
    conflitTest: conflit,
    distanceCibleM: 10_000,
    chargeRecente: null,
    chargePrecedente: null,
    seancesRpeEleve: 0,
    fatigueDeclaree: null,
    joursJournal: null,
    discipline: null,
    objectif: null,
    versionProfil: null,
    sorties: [],
    tests,
  });
  return { intelligence, lab };
}

describe('V05 — même référence de test au jour civil lu dans Intelligence et Lab', () => {
  it('un test futur seul laisse les deux lectures vides jusqu’à sa date de réalisation', () => {
    const avant = lire([ESSAI_FUTUR], JOUR);
    expect(avant.intelligence.dernierTestValide).toBeNull();
    expect(avant.lab.athlete.dernierTestValide).toBeNull();
    expect(avant.lab.prediction.estimeS).toBeNull();

    const plusTard = lire([ESSAI_FUTUR], FUTUR);
    expect(plusTard.intelligence.dernierTestValide?.date).toBe(FUTUR);
    expect(plusTard.lab.athlete.dernierTestValide).toEqual(plusTard.intelligence.dernierTestValide);
    expect(plusTard.lab.prediction.estimeS).toBe(2400);
  });

  it('ne remplace pas un test ancien concordant par un test futur unique, quel que soit l’ordre', () => {
    const tests = [ANCIEN, ESSAI_FUTUR];
    for (const ordre of [tests, [...tests].reverse()]) {
      const ancien = lire(ordre, JOUR);
      expect(ancien.intelligence.dernierTestValide?.date).toBe(ANCIEN.date);
      expect(ancien.lab.athlete.dernierTestValide).toEqual(ancien.intelligence.dernierTestValide);
      expect(ancien.lab.prediction.estimeS).toBe(ANCIEN.dureeS);
    }
  });

  it('un groupe futur contradictoire reste invisible avant sa date, puis les deux moteurs s’abstiennent', () => {
    const tests = [ANCIEN, ESSAI_FUTUR, CONFLIT_FUTUR];
    for (const ordre of [tests, [...tests].reverse()]) {
      const avant = lire(ordre, JOUR);
      expect(avant.intelligence.conflitTest).toBeUndefined();
      expect(avant.lab.athlete.conflitTest).toBeUndefined();
      expect(avant.lab.athlete.dernierTestValide).toEqual(avant.intelligence.dernierTestValide);
      expect(avant.lab.prediction.estimeS).toBe(ANCIEN.dureeS);

      const apres = lire(ordre, FUTUR);
      expect(apres.intelligence.dernierTestValide).toBeNull();
      expect(apres.lab.athlete.dernierTestValide).toBeNull();
      expect(apres.lab.athlete.conflitTest).toEqual(apres.intelligence.conflitTest);
      expect(apres.lab.prediction.conflitTest).toEqual({ date: FUTUR, protocole: ANCIEN.protocole });
      expect(apres.lab.prediction.estimeS).toBeNull();
    }
  });
});
