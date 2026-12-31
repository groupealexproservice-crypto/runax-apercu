import { describe, expect, it } from 'vitest';
import { assemblerIntelligence } from '@/lib/intelligence/assemblage';
import { IDS_MOTEURS } from '@/lib/intelligence/contrat';
import { indiceRecuperation } from '@/lib/intelligence/recuperation';
import { scorePerformance } from '@/lib/intelligence/score';
import { entrainementAdaptatif, proposerAdaptation } from '@/lib/intelligence/adaptatif';
import { scorePerformance as scoreAffiche } from '@/lib/intelligence/performance-score';
import { bilanValorisation } from '@/lib/domain/valorisation';

const bilans = [
  { date: '2026-12-20', fatigue: 2, sommeilMin: 450, qualiteSommeil: 4, note: null },
  { date: '2026-12-21', fatigue: 2, sommeilMin: 440, qualiteSommeil: 4, note: null },
  { date: '2026-12-22', fatigue: 3, sommeilMin: 420, qualiteSommeil: 3, note: null },
];

const seances = [
  { date: '2026-12-10', distanceM: 8_000, rpe: 4, doublonDe: null, sport: 'course' },
  { date: '2026-12-14', distanceM: 16_000, rpe: 5, doublonDe: null, sport: 'course' },
  { date: '2026-12-18', distanceM: 10_000, rpe: 6, doublonDe: null, sport: 'course' },
  { date: '2026-12-22', distanceM: 12_000, rpe: 5, doublonDe: null, sport: 'course' },
];

describe('huit moteurs nommés', () => {
  it('calcule un indice seulement avec assez de courses, selon la pondération documentée', () => {
    expect(scorePerformance(seances.slice(0, 2), '2026-12-25').score).toBeNull();
    const score = scorePerformance(seances, '2026-12-25');
    expect(score.score).not.toBeNull();
    expect(score.ponderation.regularite).toBe(0.25);
    expect(score.termine).toBe(false);
    expect(score.nature).toBe('estimation');
    expect(score.score).toBe(scoreAffiche(seances, '2026-12-25').valeur);
  });

  it('propose une adaptation sans l’appliquer', () => {
    const plan = entrainementAdaptatif({
      chargeRecente: 400,
      chargePrecedente: 200,
      fatigueDeclaree: null,
      joursSansSeance: 1,
      seancesManquees: 0,
    });
    expect(plan.code).toBe('alleger');
    expect(plan.appliquee).toBe(false);
    expect(plan.seanceModifiee).toBe(false);
    expect(plan.termine).toBe(false);
    expect(plan.texte).toBe(
      proposerAdaptation({
        seancesManquees: 0,
        chargeRecente: 400,
        chargePrecedente: 200,
        fatigueDeclaree: null,
        joursSansSeance: 1,
      }).texte,
    );
  });

  it('calcule un indice de récupération seulement avec assez de bilans déclarés', () => {
    expect(indiceRecuperation(bilans.slice(0, 2), '2026-12-25').indice).toBeNull();
    const indice = indiceRecuperation(bilans, '2026-12-25');
    expect(indice.indice).not.toBeNull();
    expect(indice.reference).toBe('personnelle');
    expect(indice.diagnostic).toBe(false);
    expect(indice.absents).toContain('variabilite-cardiaque');
    expect(indice.termine).toBe(false);
    const avecFutur = indiceRecuperation(
      [...bilans, { date: '2026-12-30', fatigue: 5, sommeilMin: 300, qualiteSommeil: 1, note: null }],
      '2026-12-25',
    );
    expect(avecFutur.bilansUtilises).toBe(indice.bilansUtilises);
    expect(avecFutur.indice).toBe(indice.indice);
  });

  it('assemble les huit moteurs sans les déclarer terminés et écarte Strava du score', () => {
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
        {
          date: '2026-12-21',
          distanceM: 10_000,
          rpe: 5,
          sport: 'course',
          origine: 'saisie',
          doublonDe: null,
        },
        {
          date: '2026-12-20',
          distanceM: 10_000,
          rpe: 5,
          sport: 'course',
          origine: 'fichier',
          doublonDe: 'a',
        },
        {
          date: '2026-12-19',
          distanceM: 20_000,
          rpe: 7,
          sport: 'course',
          origine: 'strava',
          doublonDe: null,
        },
      ],
      tests: [],
      bilans,
      joursSansSeance: 4,
      seancesManquees: 0,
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
    expect(lecture.intelligence.stravaExclues).toBe(1);
    expect(lecture.performanceScore.score).toBeNull();
    expect(lecture.adaptiveTraining.appliquee).toBe(false);
    expect(lecture.racePredictor.lecture.estimeS).toBe(2400);
    expect(lecture.racePredictor.passages).not.toBeNull();
    expect(lecture.riskMonitor.diagnostic).toBe(false);
    expect(lecture.dataHub.lecture.doublons).toBe(1);
    expect(lecture.digitalAthlete.lecture.seancesJournal).toBe(1);
    expect(lecture.digitalAthlete.absents).toEqual(['habitudes', 'contraintes', 'preferences']);
    expect(lecture.digitalAthlete.termine).toBe(false);
  });

  it('écarte une sortie future de l’assemblage et garde celles du jour lu', () => {
    const base = {
      aujourdhui: '2026-12-25',
      effort: { distanceM: 10_000, dureeS: 2400, date: '2026-12-21' },
      distanceCibleM: 10_000,
      chargeRecente: 400,
      chargePrecedente: 200,
      seancesRpeEleve: 0,
      fatigueDeclaree: null,
      joursJournal: 40,
      discipline: 'route',
      objectif: '10 km',
      versionProfil: 1,
      tests: [],
      bilans,
      joursSansSeance: 1,
      seancesManquees: 0,
    };
    const duJour = {
      date: '2026-12-25',
      distanceM: 8_000,
      rpe: 5,
      sport: 'course',
      origine: 'saisie' as const,
      doublonDe: null,
    };
    const future = { ...duJour, date: '2026-12-30', distanceM: 21_000 };
    const sans = assemblerIntelligence({ ...base, sorties: [duJour] });
    const avec = assemblerIntelligence({ ...base, sorties: [duJour, future] });
    expect(avec.digitalAthlete.lecture.seancesJournal).toBe(1);
    expect(avec.digitalAthlete.lecture.metresConnus).toBe(8_000);
    expect(avec.dataHub.lecture.seances).toBe(1);
    expect(avec.performanceScore.score).toBe(sans.performanceScore.score);
    expect(avec.digitalAthlete.termine).toBe(false);
  });
});

describe('règle de valorisation', () => {
  it('refuse un identifiant dupliqué et ne compte un coût qu’avec les deux preuves', () => {
    expect(() =>
      bilanValorisation([
        {
          id: 'A',
          construit: true,
          preuveTechnique: 'test',
          preuveJuridique: null,
          coutCentimes: 100,
          preuveCout: 'facture',
        },
        {
          id: 'A',
          construit: true,
          preuveTechnique: 'test',
          preuveJuridique: null,
          coutCentimes: 100,
          preuveCout: 'facture',
        },
      ]),
    ).toThrow(/dupliqué/);
    const sansPreuve = bilanValorisation([
      {
        id: 'A',
        construit: true,
        preuveTechnique: 'test',
        preuveJuridique: null,
        coutCentimes: 12_500_000,
        preuveCout: null,
      },
    ]);
    expect(sansPreuve.coutCentimes).toBeNull();
    const prouve = bilanValorisation([
      {
        id: 'A',
        construit: true,
        preuveTechnique: 'test',
        preuveJuridique: null,
        coutCentimes: 100,
        preuveCout: 'facture',
      },
    ]);
    expect(prouve.coutCentimes).toBe(100);
  });
});
