import { suiteParitePredictionServices } from '../partages/parite-prediction-services';
import { stockageJsonDeTest } from '../partages/stockages';

suiteParitePredictionServices(stockageJsonDeTest);

import { expect, it } from 'vitest';
import { assemblerIntelligence } from '@/lib/intelligence/assemblage';

it('le contrat historique transmet une provenance explicite et le nombre connu de jours sans séance', () => {
  const entree: Parameters<typeof assemblerIntelligence>[0] = {
    aujourdhui: '2026-12-25',
    effort: { distanceM: 10_000, dureeS: 2400, date: '2026-12-11' },
    distanceCibleM: 10_000,
    sourcePrediction: 'test-valide',
    chargeRecente: null,
    chargePrecedente: null,
    seancesRpeEleve: 0,
    fatigueDeclaree: null,
    joursJournal: null,
    discipline: null,
    objectif: null,
    versionProfil: null,
    sorties: [],
    tests: [],
    bilans: [],
    accordRecuperation: false,
    joursSansSeance: 9,
    seancesManquees: 0,
  };
  expect(assemblerIntelligence(entree).racePredictor.lecture).toMatchObject({
    source: 'test-valide',
    estimeS: 2400,
    confiance: 'elevee',
  });
  expect(assemblerIntelligence({ ...entree, joursSansSeance: null }).racePredictor.lecture).toMatchObject({
    source: 'test-valide',
    estimeS: 2400,
    confiance: 'moyenne',
  });
});
