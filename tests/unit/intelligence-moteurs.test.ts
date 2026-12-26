import { describe, expect, it } from 'vitest';
import { assemblerIntelligence } from '@/lib/intelligence/assemblage';
import { IDS_MOTEURS } from '@/lib/intelligence/contrat';
import { indiceRecuperation } from '@/lib/intelligence/recuperation';
import { scorePerformance } from '@/lib/intelligence/score';
import { entrainementAdaptatif } from '@/lib/intelligence/adaptatif';

const bilans = [
  { date: '2026-12-20', fatigue: 2, sommeilMin: 450, qualiteSommeil: 4, note: null },
  { date: '2026-12-21', fatigue: 2, sommeilMin: 440, qualiteSommeil: 4, note: null },
  { date: '2026-12-22', fatigue: 3, sommeilMin: 420, qualiteSommeil: 3, note: null },
];

describe('huit moteurs nommés', () => {
  it('refuse un score tant qu’aucune pondération n’est documentée', () => {
    const score = scorePerformance();
    expect(score.score).toBeNull();
    expect(score.ponderation).toBeNull();
    expect(score.etat).toBe('non_construit');
    expect(score.termine).toBe(false);
  });

  it('ne présente pas le plan d’exemple comme un entraînement adaptatif', () => {
    const plan = entrainementAdaptatif();
    expect(plan.etat).toBe('non_construit');
    expect(plan.seanceModifiee).toBe(false);
    expect(plan.semaineReplanifiee).toBe(false);
  });

  it('calcule un indice de récupération seulement avec assez de bilans déclarés', () => {
    expect(indiceRecuperation(bilans.slice(0, 2), '2026-12-25').indice).toBeNull();
    const indice = indiceRecuperation(bilans, '2026-12-25');
    expect(indice.indice).not.toBeNull();
    expect(indice.reference).toBe('personnelle');
    expect(indice.diagnostic).toBe(false);
    expect(indice.absents).toContain('variabilite-cardiaque');
    expect(indice.confiance).toBe('insuffisante');
    expect(indice.termine).toBe(false);
  });

  it('assemble les huit moteurs sans les déclarer terminés ni inventer de recommandation', () => {
    const lecture = assemblerIntelligence({
      aujourdhui: '2026-12-25',
      effort: { distanceM: 10_000, dureeS: 2400, date: '2026-12-21' },
      distanceCibleM: 10_000,
      chargeRecente: 400,
      chargePrecedente: 200,
      seancesRpeEleve: 2,
      fatigueDeclaree: 4,
      joursJournal: 40,
      discipline: 'route',
      objectif: '10 km',
      versionProfil: 1,
      sorties: [
        { distanceM: 10_000, origine: 'saisie', doublonDe: null },
        { distanceM: 10_000, origine: 'fichier', doublonDe: 'a' },
      ],
      tests: [],
      bilans,
    });
    const fiches = [
      lecture.intelligence,
      lecture.performanceScore,
      lecture.recoveryIndex,
      lecture.adaptiveTraining,
      lecture.digitalAthlete,
      lecture.racePredictor,
      lecture.riskMonitor,
      lecture.dataHub,
    ];
    expect(fiches.map((fiche) => fiche.id)).toEqual([...IDS_MOTEURS]);
    expect(fiches.every((fiche) => fiche.termine === false && fiche.version === 1)).toBe(true);
    expect(lecture.intelligence.recommandations).toEqual([]);
    expect(lecture.performanceScore.score).toBeNull();
    expect(lecture.racePredictor.lecture.estimeS).toBe(2400);
    expect(lecture.racePredictor.passages).not.toBeNull();
    expect(lecture.riskMonitor.diagnostic).toBe(false);
    expect(lecture.dataHub.lecture.doublons).toBe(1);
    expect(lecture.digitalAthlete.lecture.nature).toBe('statistique');
    expect(lecture.digitalAthlete.lecture.seancesJournal).toBe(1);
  });
});
