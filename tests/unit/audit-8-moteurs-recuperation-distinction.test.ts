import { describe, expect, it } from 'vitest';
import { assemblerIntelligence } from '@/lib/intelligence/assemblage';
import { entrainementAdaptatif, proposerAdaptation } from '@/lib/intelligence/adaptatif';
import { CONCEPT_FATIGUE_DECLAREE, indiceRecuperation as indiceFatigueDeclaree } from '@/lib/intelligence/recuperation';
import { indiceRecuperation as indiceComposite } from '@/lib/intelligence/recovery-index';

const JOUR = '2026-12-26';

const bilans = [
  { date: '2026-12-20', fatigue: 2, sommeilMin: 450, qualiteSommeil: 4, note: null },
  { date: '2026-12-21', fatigue: 2, sommeilMin: 440, qualiteSommeil: 4, note: null },
  { date: '2026-12-22', fatigue: 3, sommeilMin: 420, qualiteSommeil: 3, note: null },
];

const bilansIndex = bilans.map(({ date, fatigue, sommeilMin, qualiteSommeil }) => ({
  date,
  fatigue,
  sommeilMin,
  qualiteSommeil,
}));

describe('distinction des deux lectures de récupération', () => {
  it('nomme l’indice contrat comme fatigue déclarée, distinct de l’indice composite de la page', () => {
    const contrat = indiceFatigueDeclaree(bilans, JOUR, true);
    expect(contrat.concept).toBe('fatigue-declaree');
    expect(contrat.appellation).toBe(CONCEPT_FATIGUE_DECLAREE.appellation);
    expect(contrat.appellation).not.toBe('Indice de récupération');
    expect(contrat.finalite).toMatch(/fatigue déclarée/);
    expect(contrat.interpretation).toMatch(/indice composite/);
    expect(contrat.absents).toContain('sommeil');
    expect(contrat.absents).toContain('qualite-sommeil');
  });

  it('ne fait pas converger 45 et 67 : ce sont deux concepts, pas un même indicateur', () => {
    const composite = indiceComposite({
      accord: true,
      bilans: bilansIndex,
      aujourdhui: JOUR,
      chargeRecente: 525,
      chargePrecedente: 700,
    });
    const fatigue = indiceFatigueDeclaree(bilans, JOUR, true);
    expect(composite.valeur).toBe(45);
    expect(fatigue.indice).toBe(67);
    expect(composite.valeur).not.toBe(fatigue.indice);
    expect(fatigue.appellation).toBe('Indice de fatigue déclarée');
  });

  it('laisse les deux lectures vides sans accord, sans substituer la valeur la plus favorable', () => {
    const composite = indiceComposite({
      accord: false,
      bilans: bilansIndex,
      aujourdhui: JOUR,
      chargeRecente: 525,
      chargePrecedente: 700,
    });
    const fatigue = indiceFatigueDeclaree(bilans, JOUR, false);
    expect(composite.valeur).toBeNull();
    expect(fatigue.indice).toBeNull();
    expect(fatigue.bilansUtilises).toBe(0);
  });

  it('n’utilise ni 45 ni 67 pour l’entraînement adaptatif', () => {
    const sansFatigueForte = proposerAdaptation({
      seancesManquees: 0,
      chargeRecente: 525,
      chargePrecedente: 700,
      fatigueDeclaree: 3,
      joursSansSeance: 1,
    });
    expect(sansFatigueForte.code).toBe('aucune');
    expect(sansFatigueForte.appliquee).toBe(false);

    const fatigueForte = proposerAdaptation({
      seancesManquees: 0,
      chargeRecente: 525,
      chargePrecedente: 700,
      fatigueDeclaree: 4,
      joursSansSeance: 1,
    });
    expect(fatigueForte.code).toBe('recuperer');

    const chargeHausse = proposerAdaptation({
      seancesManquees: 0,
      chargeRecente: 1000,
      chargePrecedente: 700,
      fatigueDeclaree: 3,
      joursSansSeance: 1,
    });
    expect(chargeHausse.code).toBe('alleger');

    const donneesAbsentes = proposerAdaptation({
      seancesManquees: 0,
      chargeRecente: null,
      chargePrecedente: null,
      fatigueDeclaree: null,
      joursSansSeance: null,
    });
    expect(['aucune', 'indisponible']).toContain(donneesAbsentes.code);
    expect(donneesAbsentes.appliquee).toBe(false);
  });

  it('retire la fatigue de l’assemblage sans accord, sans lire l’indice de fatigue déclarée', () => {
    const lecture = assemblerIntelligence({
      aujourdhui: JOUR,
      effort: null,
      distanceCibleM: null,
      chargeRecente: 525,
      chargePrecedente: 700,
      seancesRpeEleve: 0,
      fatigueDeclaree: 4,
      joursJournal: 16,
      discipline: null,
      objectif: null,
      versionProfil: null,
      sorties: [],
      tests: [],
      bilans,
      accordRecuperation: false,
      joursSansSeance: 1,
      seancesManquees: 0,
    });
    expect(lecture.recoveryIndex.indice).toBeNull();
    expect(lecture.recoveryIndex.appellation).toBe('Indice de fatigue déclarée');
    expect(lecture.adaptiveTraining.code).toBe('aucune');
    expect(lecture.adaptiveTraining.appliquee).toBe(false);
  });

  it('propose de récupérer seulement si la fatigue déclarée atteint 4, indépendamment des deux indices', () => {
    const adaptation = entrainementAdaptatif({
      chargeRecente: 525,
      chargePrecedente: 700,
      fatigueDeclaree: 4,
      joursSansSeance: 1,
      seancesManquees: 0,
    });
    expect(adaptation.code).toBe('recuperer');
    expect(adaptation.seanceModifiee).toBe(false);
    expect(adaptation.semaineReplanifiee).toBe(false);
    expect(adaptation.appliquee).toBe(false);
    expect(indiceFatigueDeclaree(bilans, JOUR, true).indice).toBe(67);
  });
});
