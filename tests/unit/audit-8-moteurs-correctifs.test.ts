import { describe, expect, it } from 'vitest';
import { assemblerIntelligence } from '@/lib/intelligence/assemblage';
import { indiceRecuperation } from '@/lib/intelligence/recuperation';
import { scorePerformance } from '@/lib/intelligence/score';
import { scorePerformance as scoreAffiche } from '@/lib/intelligence/performance-score';
import { assemblerAthleteNumerique } from '@/lib/performance-lab/athlete-numerique';
import { allureRalentie, signauxPrudents } from '@/lib/performance-lab/signaux';

const JOUR = '2026-12-25';

const bilans = [
  { date: '2026-12-20', fatigue: 2, sommeilMin: 450, qualiteSommeil: 4, note: null },
  { date: '2026-12-21', fatigue: 2, sommeilMin: 440, qualiteSommeil: 4, note: null },
  { date: '2026-12-22', fatigue: 3, sommeilMin: 420, qualiteSommeil: 3, note: null },
];

describe('correctifs d’audit des huit moteurs', () => {
  it('refuse de renormaliser le score quand la progression n’a pas de base', () => {
    const seances = [
      { date: '2026-12-20', distanceM: 8_000, dureeS: 2400, rpe: 4, doublonDe: null, sport: 'course' },
      { date: '2026-12-22', distanceM: 12_000, dureeS: 3600, rpe: 5, doublonDe: null, sport: 'course' },
      { date: '2026-12-24', distanceM: 10_000, dureeS: 3000, rpe: 6, doublonDe: null, sport: 'course' },
    ];
    const affiche = scoreAffiche(seances, JOUR);
    expect(affiche.composantes.progression).toBeNull();
    const fiche = scorePerformance(seances, JOUR);
    expect(fiche.score).toBeNull();
    expect(fiche.etat).toBe('insuffisant');
    expect(fiche.confiance).toBe('insuffisante');
    expect(fiche.composantes.progression).toBeNull();
    expect(fiche.raison).toMatch(/n’est pas renormalisé/);
    expect(fiche.termine).toBe(false);
    if (affiche.valeur !== null) {
      expect(affiche.valeur).toBeGreaterThan(0);
    }
  });

  it('garde le score comparable quand les six composantes sont présentes', () => {
    const seances = [
      { date: '2026-12-10', distanceM: 8_000, dureeS: 2400, rpe: 4, doublonDe: null, sport: 'course' },
      { date: '2026-12-14', distanceM: 16_000, dureeS: 4800, rpe: 5, doublonDe: null, sport: 'course' },
      { date: '2026-12-18', distanceM: 10_000, dureeS: 3000, rpe: 6, doublonDe: null, sport: 'course' },
      { date: '2026-12-22', distanceM: 12_000, dureeS: 3600, rpe: 5, doublonDe: null, sport: 'course' },
    ];
    const fiche = scorePerformance(seances, JOUR);
    expect(fiche.score).toBe(scoreAffiche(seances, JOUR).valeur);
    expect(fiche.score).not.toBeNull();
  });

  it('laisse l’indice de récupération vide sans accord, même avec assez de bilans', () => {
    expect(indiceRecuperation(bilans, JOUR, false).indice).toBeNull();
    expect(indiceRecuperation(bilans, JOUR, false).bilansUtilises).toBe(0);
    expect(indiceRecuperation(bilans, JOUR).indice).not.toBeNull();
  });

  it('ignore une fatigue hors de l’échelle 1 à 5, sans la traiter comme un zéro', () => {
    const horsEchelle = [
      { date: '2026-12-20', fatigue: 0, sommeilMin: 450, qualiteSommeil: 4, note: null },
      { date: '2026-12-21', fatigue: 6, sommeilMin: 440, qualiteSommeil: 4, note: null },
      { date: '2026-12-22', fatigue: 3, sommeilMin: 420, qualiteSommeil: 3, note: null },
    ];
    expect(indiceRecuperation(horsEchelle, JOUR).indice).toBeNull();
    expect(indiceRecuperation(horsEchelle, JOUR).bilansUtilises).toBe(1);
  });

  it('écarte Strava du hub et de l’athlète numérique, et n’invente pas d’allure sans durée', () => {
    const lecture = assemblerIntelligence({
      aujourdhui: JOUR,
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
        {
          date: '2026-12-18',
          distanceM: 5_000,
          rpe: 3,
          sport: 'marche',
          origine: 'saisie',
          doublonDe: null,
        },
      ],
      tests: [],
      bilans,
      accordRecuperation: true,
      joursSansSeance: 4,
      seancesManquees: 0,
    });
    expect(lecture.intelligence.stravaExclues).toBe(1);
    expect(lecture.dataHub.lecture.seances).toBe(3);
    expect(lecture.dataHub.lecture.sources).toEqual({ saisie: 2, fichier: 1, autre: 0 });
    expect(lecture.digitalAthlete.lecture.seancesJournal).toBe(1);
    expect(lecture.digitalAthlete.lecture.metresConnus).toBe(10_000);
    expect(lecture.riskMonitor.signaux.some((signal) => signal.code === 'allure-ralentie')).toBe(false);
    expect(lecture.recoveryIndex.indice).not.toBeNull();
  });

  it('n’utilise aucun bilan de récupération dans l’assemblage sans accord', () => {
    const lecture = assemblerIntelligence({
      aujourdhui: JOUR,
      effort: null,
      distanceCibleM: null,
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
      bilans,
      accordRecuperation: false,
      joursSansSeance: null,
      seancesManquees: 0,
    });
    expect(lecture.recoveryIndex.indice).toBeNull();
    expect(lecture.recoveryIndex.bilansUtilises).toBe(0);
  });

  it('signale une allure ralentie seulement quand les durées autorisées sont fournies', () => {
    const lecture = assemblerIntelligence({
      aujourdhui: '2026-12-26',
      effort: null,
      distanceCibleM: null,
      chargeRecente: null,
      chargePrecedente: null,
      seancesRpeEleve: 0,
      fatigueDeclaree: null,
      joursJournal: 40,
      discipline: null,
      objectif: null,
      versionProfil: null,
      sorties: [
        {
          date: '2026-12-10',
          distanceM: 10_000,
          dureeS: 3000,
          rpe: 5,
          sport: 'course',
          origine: 'saisie',
          doublonDe: null,
        },
        {
          date: '2026-12-12',
          distanceM: 10_000,
          dureeS: 3000,
          rpe: 5,
          sport: 'course',
          origine: 'saisie',
          doublonDe: null,
        },
        {
          date: '2026-12-22',
          distanceM: 10_000,
          dureeS: 3400,
          rpe: 5,
          sport: 'course',
          origine: 'saisie',
          doublonDe: null,
        },
        {
          date: '2026-12-24',
          distanceM: 10_000,
          dureeS: 3400,
          rpe: 5,
          sport: 'course',
          origine: 'saisie',
          doublonDe: null,
        },
        {
          date: '2026-12-23',
          distanceM: 10_000,
          dureeS: 2000,
          rpe: 5,
          sport: 'course',
          origine: 'strava',
          doublonDe: null,
        },
      ],
      tests: [],
      bilans: [],
      joursSansSeance: 2,
      seancesManquees: 0,
    });
    expect(lecture.riskMonitor.signaux.map((signal) => signal.code)).toContain('allure-ralentie');
    expect(lecture.intelligence.stravaExclues).toBe(1);
  });

  it('ne compte ni la marche ni Strava dans l’athlète numérique quand le sport et l’origine sont connus', () => {
    const athlete = assemblerAthleteNumerique({
      discipline: 'route',
      objectif: '10 km',
      versionProfil: 1,
      seances: [
        { distanceM: 10_000, doublonDe: null, sport: 'course', origine: 'saisie' },
        { distanceM: 8_000, doublonDe: null, sport: 'marche', origine: 'saisie' },
        { distanceM: 21_000, doublonDe: null, sport: 'course', origine: 'strava' },
        { distanceM: 10_000, doublonDe: 'a', sport: 'course', origine: 'fichier' },
      ],
      tests: [],
    });
    expect(athlete.seancesJournal).toBe(1);
    expect(athlete.metresConnus).toBe(10_000);
  });

  it('ne compare pas une charge non finie, et distingue une allure nulle d’une allure absente', () => {
    const signaux = signauxPrudents({
      chargeRecente: Number.NaN,
      chargePrecedente: 200,
      seancesRpeEleve: 0,
      fatigueDeclaree: null,
      joursJournal: 40,
      allureRalentie: null,
    });
    expect(signaux.map((signal) => signal.code)).toEqual([]);
    expect(
      allureRalentie(
        [
          { date: '2026-12-10', distanceM: 10_000, dureeS: 3000 },
          { date: '2026-12-12', distanceM: 0, dureeS: 3000 },
        ],
        '2026-12-26',
      ),
    ).toBeNull();
  });

  it('refuse les charges négatives, infinies ou absentes, sans inventer une hausse', () => {
    const base = {
      seancesRpeEleve: 0,
      fatigueDeclaree: null,
      joursJournal: 40,
      allureRalentie: false as boolean | null,
    };
    expect(
      signauxPrudents({ ...base, chargeRecente: null, chargePrecedente: 200 }).map((signal) => signal.code),
    ).toEqual([]);
    expect(
      signauxPrudents({ ...base, chargeRecente: 400, chargePrecedente: null }).map((signal) => signal.code),
    ).toEqual([]);
    expect(
      signauxPrudents({ ...base, chargeRecente: -10, chargePrecedente: 200 }).map((signal) => signal.code),
    ).toEqual([]);
    expect(signauxPrudents({ ...base, chargeRecente: 400, chargePrecedente: -1 }).map((signal) => signal.code)).toEqual(
      [],
    );
    expect(
      signauxPrudents({ ...base, chargeRecente: Number.POSITIVE_INFINITY, chargePrecedente: 200 }).map(
        (signal) => signal.code,
      ),
    ).toEqual([]);
    expect(signauxPrudents({ ...base, chargeRecente: 0, chargePrecedente: 0 }).map((signal) => signal.code)).toEqual(
      [],
    );
    expect(
      signauxPrudents({ ...base, chargeRecente: 400, chargePrecedente: 200 }).map((signal) => signal.code),
    ).toEqual(['charge-hausse']);
  });

  it('ignore une fatigue NaN, négative ou absente, et un bilan hors fenêtre', () => {
    const invalides = [
      { date: '2026-12-20', fatigue: Number.NaN, sommeilMin: 450, qualiteSommeil: 4, note: null },
      { date: '2026-12-21', fatigue: -2, sommeilMin: 440, qualiteSommeil: 4, note: null },
      { date: '2026-12-22', fatigue: null, sommeilMin: 420, qualiteSommeil: 3, note: null },
      { date: '2026-11-01', fatigue: 2, sommeilMin: 420, qualiteSommeil: 3, note: null },
      { date: '2026-12-26', fatigue: 2, sommeilMin: 420, qualiteSommeil: 3, note: null },
    ];
    expect(indiceRecuperation(invalides, JOUR).indice).toBeNull();
    expect(indiceRecuperation(invalides, JOUR).bilansUtilises).toBe(0);
  });

  it('ne change pas le score contrat quand un doublon ou une sortie Strava s’ajoute', () => {
    const base = [
      { date: '2026-12-10', distanceM: 8_000, dureeS: 2400, rpe: 4, doublonDe: null, sport: 'course' },
      { date: '2026-12-14', distanceM: 16_000, dureeS: 4800, rpe: 5, doublonDe: null, sport: 'course' },
      { date: '2026-12-18', distanceM: 10_000, dureeS: 3000, rpe: 6, doublonDe: null, sport: 'course' },
      { date: '2026-12-22', distanceM: 12_000, dureeS: 3600, rpe: 5, doublonDe: null, sport: 'course' },
    ];
    const avecDoublon = [
      ...base,
      { date: '2026-12-22', distanceM: 12_000, dureeS: 3600, rpe: 5, doublonDe: 'x', sport: 'course' },
    ];
    expect(scorePerformance(avecDoublon, JOUR).score).toBe(scorePerformance(base, JOUR).score);
    const lectureSans = assemblerIntelligence({
      aujourdhui: JOUR,
      effort: null,
      distanceCibleM: null,
      chargeRecente: null,
      chargePrecedente: null,
      seancesRpeEleve: 0,
      fatigueDeclaree: null,
      joursJournal: 40,
      discipline: null,
      objectif: null,
      versionProfil: null,
      sorties: base.map((seance) => ({ ...seance, origine: 'saisie' as const })),
      tests: [],
      bilans: [],
      joursSansSeance: 3,
      seancesManquees: 0,
    });
    const lectureAvecStrava = assemblerIntelligence({
      aujourdhui: JOUR,
      effort: null,
      distanceCibleM: null,
      chargeRecente: null,
      chargePrecedente: null,
      seancesRpeEleve: 0,
      fatigueDeclaree: null,
      joursJournal: 40,
      discipline: null,
      objectif: null,
      versionProfil: null,
      sorties: [
        ...base.map((seance) => ({ ...seance, origine: 'saisie' as const })),
        {
          date: '2026-12-23',
          distanceM: 21_000,
          rpe: 8,
          sport: 'course',
          origine: 'strava',
          doublonDe: null,
        },
      ],
      tests: [],
      bilans: [],
      joursSansSeance: 3,
      seancesManquees: 0,
    });
    expect(lectureAvecStrava.performanceScore.score).toBe(lectureSans.performanceScore.score);
    expect(lectureAvecStrava.intelligence.stravaExclues).toBe(1);
    expect(lectureAvecStrava.dataHub.lecture.seances).toBe(lectureSans.dataHub.lecture.seances);
  });

  it('garde saisie, fichier, direct et connecteur dans le hub et l’athlète, hors Strava', () => {
    const lecture = assemblerIntelligence({
      aujourdhui: JOUR,
      effort: null,
      distanceCibleM: null,
      chargeRecente: null,
      chargePrecedente: null,
      seancesRpeEleve: 0,
      fatigueDeclaree: null,
      joursJournal: 40,
      discipline: 'route',
      objectif: '10 km',
      versionProfil: 1,
      sorties: [
        {
          date: '2026-12-20',
          distanceM: 5_000,
          rpe: 4,
          sport: 'course',
          origine: 'saisie',
          doublonDe: null,
        },
        {
          date: '2026-12-21',
          distanceM: 6_000,
          rpe: 4,
          sport: 'course',
          origine: 'fichier',
          doublonDe: null,
        },
        {
          date: '2026-12-22',
          distanceM: 7_000,
          rpe: 4,
          sport: 'course',
          origine: 'direct',
          doublonDe: null,
        },
        {
          date: '2026-12-23',
          distanceM: 8_000,
          rpe: 4,
          sport: 'course',
          origine: 'connecteur',
          doublonDe: null,
        },
        {
          date: '2026-12-24',
          distanceM: 21_000,
          rpe: 5,
          sport: 'course',
          origine: 'strava',
          doublonDe: null,
        },
      ],
      tests: [],
      bilans: [],
      joursSansSeance: 1,
      seancesManquees: 0,
    });
    expect(lecture.intelligence.stravaExclues).toBe(1);
    expect(lecture.dataHub.lecture.seances).toBe(4);
    expect(lecture.dataHub.lecture.sources).toEqual({ saisie: 1, fichier: 1, autre: 2 });
    expect(lecture.digitalAthlete.lecture.seancesJournal).toBe(4);
    expect(lecture.digitalAthlete.lecture.metresConnus).toBe(26_000);
  });

  it('écarte une distance non finie ou négative de l’athlète, sans retirer une distance nulle réelle', () => {
    const athlete = assemblerAthleteNumerique({
      discipline: null,
      objectif: null,
      versionProfil: null,
      seances: [
        { distanceM: 10_000, doublonDe: null, sport: 'course', origine: 'saisie' },
        { distanceM: Number.NaN, doublonDe: null, sport: 'course', origine: 'fichier' },
        { distanceM: -100, doublonDe: null, sport: 'course', origine: 'direct' },
        { distanceM: 0, doublonDe: null, sport: 'course', origine: 'connecteur' },
      ],
      tests: [],
    });
    expect(athlete.seancesJournal).toBe(2);
    expect(athlete.metresConnus).toBe(10_000);
  });
});
