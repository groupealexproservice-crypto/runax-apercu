import { describe, expect, it } from 'vitest';
import { predireRiegel } from '@/lib/domain/riegel';
import {
  choisirEffortPrediction,
  effortPredictionValide,
  predireCourseIntelligence,
  type EffortSource,
  type TestCourse,
} from '@/lib/intelligence/prediction-course';

const JOUR = '2026-12-26';
const EFFORT: EffortSource = { distanceM: 10_000, dureeS: 2400, date: '2026-12-20', origine: 'saisie' };

/**
 * Oracle de comparaison : tri historique à 0f1b7a67, avec rejet d'un test si son groupe de tête se contredit.
 * Le filtre et la formule restent partagés ; les assertions explicites vérifient les exclusions.
 */
function selectionHistorique(
  efforts: readonly EffortSource[],
  tests: readonly TestCourse[],
  jour: string,
): ReturnType<typeof choisirEffortPrediction> {
  const testsValides = tests
    .filter(
      (t) =>
        t.valideHumain &&
        t.date <= jour &&
        effortPredictionValide({ distanceM: t.distanceM, dureeS: t.dureeS, date: t.date }, jour),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || a.protocole.localeCompare(b.protocole));
  const test = testsValides[0];
  const mesures = new Set(
    testsValides
      .filter((t) => t.date === test?.date && t.protocole === test?.protocole)
      .map((t) => JSON.stringify([t.distanceM, t.dureeS])),
  );
  if (test && mesures.size === 1)
    return { effort: { distanceM: test.distanceM, dureeS: test.dureeS, date: test.date }, source: 'test-valide' };
  const candidats = efforts.filter((e) => effortPredictionValide(e, jour));
  const meilleur = [...candidats].sort(
    (a, b) =>
      predireRiegel(a.dureeS, a.distanceM / 1000, 10) - predireRiegel(b.dureeS, b.distanceM / 1000, 10) ||
      b.date.localeCompare(a.date),
  )[0];
  return meilleur ? { effort: meilleur, source: 'effort-journal' } : null;
}

function verifier(
  efforts: readonly EffortSource[],
  tests: readonly TestCourse[] = [],
  jour = JOUR,
): ReturnType<typeof choisirEffortPrediction> {
  // Le moteur ne doit ni trier les entrées elles-mêmes, ni modifier un objet.
  const journal = Object.freeze(efforts.map((s) => Object.freeze(s)));
  const controles = Object.freeze(tests.map((s) => Object.freeze(s)));
  const attendu = selectionHistorique(journal, controles, jour);
  const obtenu = choisirEffortPrediction(journal, controles, jour);
  expect(obtenu).toStrictEqual(attendu);
  if (attendu?.source === 'effort-journal') expect(obtenu?.effort).toBe(attendu.effort);
  for (const distanceCible of [null, 1500, 10_000, 21_097.5, 42_195, Number.NaN, Number.MAX_VALUE]) {
    for (const joursSansSeance of [null, 2]) {
      expect(
        predireCourseIntelligence(obtenu?.effort ?? null, distanceCible, jour, {
          source: obtenu?.source,
          joursSansSeance,
        }),
      ).toStrictEqual(
        predireCourseIntelligence(attendu?.effort ?? null, distanceCible, jour, {
          source: attendu?.source,
          joursSansSeance,
        }),
      );
    }
  }
  return obtenu;
}

function testCourse(extra: Partial<TestCourse> = {}): TestCourse {
  return { protocole: 'A', date: JOUR, distanceM: 3000, dureeS: 900, valideHumain: true, ...extra };
}

describe('PERF-01 — sélection Riegel, abstention sur un test contradictoire et restitution', () => {
  it('respecte le vide et ne transforme pas une entrée invalide en effort', () => {
    expect(verifier([])).toBeNull();
    const invalides: EffortSource[] = [
      { ...EFFORT, origine: 'strava' },
      { ...EFFORT, doublonDe: 'source' },
      { ...EFFORT, sport: 'marche' },
      { ...EFFORT, sport: 'autre' },
      { ...EFFORT, date: '2026-12-27' },
      { ...EFFORT, date: '2026-02-30' },
      { ...EFFORT, date: '' },
      { ...EFFORT, distanceM: 1499.999 },
      { ...EFFORT, distanceM: Number.MIN_VALUE },
      { ...EFFORT, distanceM: Number.NaN },
      { ...EFFORT, distanceM: Number.POSITIVE_INFINITY },
      { ...EFFORT, dureeS: Number.NaN },
      { ...EFFORT, dureeS: Number.NEGATIVE_INFINITY },
      { ...EFFORT, dureeS: 0 },
      { ...EFFORT, dureeS: -1 },
      { ...EFFORT, dureeS: 1499.999 },
      { ...EFFORT, dureeS: 7200.001 },
    ];
    expect(verifier(invalides)).toBeNull();
    expect(verifier([...invalides, EFFORT])?.effort).toBe(EFFORT);
    expect(verifier([EFFORT], [], '2026-02-30')).toBeNull();
  });

  it('priorise toujours un test humain admissible, date décroissante puis protocole', () => {
    const ancien = testCourse({ protocole: 'A', date: '2026-12-24', dureeS: 480 });
    const recentB = testCourse({ protocole: 'B', dureeS: 720 });
    const recentA = testCourse({ protocole: 'A', dureeS: 900 });
    const memeCle = testCourse({ protocole: 'A', dureeS: 1000 });
    const invalides = [
      testCourse({ date: '2026-12-27' }),
      testCourse({ date: '2026-02-30' }),
      testCourse({ valideHumain: false, protocole: '0' }),
      testCourse({ distanceM: Number.NaN }),
      testCourse({ dureeS: Number.POSITIVE_INFINITY }),
      testCourse({ distanceM: 1499 }),
    ];
    const rapide = { ...EFFORT, dureeS: 1500 };
    const liste = [ancien, recentB, ...invalides, recentA, { ...recentA }];
    expect(verifier([rapide], liste)).toEqual({
      effort: { distanceM: recentA.distanceM, dureeS: recentA.dureeS, date: recentA.date },
      source: 'test-valide',
    });
    expect(verifier([rapide], [...liste].reverse())?.effort.dureeS).toBe(recentA.dureeS);
    for (const essais of [[...liste, memeCle], [memeCle, ...liste].reverse()]) {
      expect(verifier([rapide], essais)?.effort).toBe(rapide);
      expect(verifier([], essais)).toBeNull();
    }
    expect(verifier([rapide], invalides)?.effort).toBe(rapide);
  });

  it('choisit le minimum, départage par date la plus récente, puis conserve la première identité égale', () => {
    const ancien = { ...EFFORT, date: '2026-12-01', deniveleM: 10 };
    const recentPremier = { ...EFFORT, date: JOUR, deniveleM: 20 };
    const recentDeuxieme = { ...EFFORT, date: JOUR, deniveleM: 30 };
    const lent = { ...EFFORT, date: JOUR, dureeS: 3000 };
    expect(verifier([lent, ancien, recentPremier, recentDeuxieme])?.effort).toBe(recentPremier);
    expect(verifier([recentDeuxieme, recentPremier, ancien, lent])?.effort).toBe(recentDeuxieme);
    const rapideAncien = { ...ancien, dureeS: 2200 };
    expect(verifier([recentPremier, rapideAncien, recentDeuxieme])?.effort).toBe(rapideAncien);
  });

  it('préserve les bornes d’allure, de distance et les équivalents minuscules', () => {
    const courtMin = { ...EFFORT, distanceM: 1500, dureeS: 225 };
    const lentMax = { ...EFFORT, distanceM: 1500, dureeS: 1080 };
    expect(verifier([lentMax, courtMin])?.effort).toBe(courtMin);
    const distanceM = Number.MAX_VALUE;
    const enorme = { ...EFFORT, distanceM, dureeS: (distanceM / 1000) * 300 };
    const enormeRecent = { ...enorme, date: JOUR, origine: 'fichier' };
    // Cette entrée finie est extrême, mais déjà admise par le code historique
    // et sa clé minuscule est positive mais s'arrondit à zéro : pas de nouveau filtre.
    expect(effortPredictionValide(enorme, JOUR)).toBe(true);
    const cle = predireRiegel(enorme.dureeS, enorme.distanceM / 1000, 10);
    expect(cle).toBeGreaterThan(0);
    expect(Math.round(cle)).toBe(0);
    expect(verifier([EFFORT, enorme, enormeRecent])?.effort).toBe(enormeRecent);
    expect(verifier([enormeRecent, { ...enormeRecent, deniveleM: 8 }])?.effort).toBe(enormeRecent);
  });

  it('compare le tri historique sur 120 mélanges déterministes, permutations et tests non uniformes', () => {
    let graine = 0x42af2319;
    const tirage = (n: number) => {
      graine = (Math.imul(graine, 1664525) + 1013904223) >>> 0;
      return graine % n;
    };
    const choisir = <T>(valeurs: readonly T[]): T => valeurs[tirage(valeurs.length)]!;
    for (let lot = 0; lot < 120; lot += 1) {
      const efforts: EffortSource[] = Array.from({ length: tirage(101) }, (_, i) => {
        const distanceM = choisir([1000, 1500, 3000, 5000, 10_000, 21_097.5, 42_195, Number.MAX_VALUE, Number.NaN]);
        const allure = choisir([149, 150, 155, 240, 300, 720, 721, Number.NaN]);
        return {
          distanceM,
          dureeS: (distanceM / 1000) * allure,
          date: choisir(['2025-07-01', '2026-12-01', '2026-12-24', JOUR, '2026-12-27', '2026-02-30']),
          sport: choisir(['course', 'course', 'course', 'marche', undefined]),
          origine: choisir(['saisie', 'fichier', 'strava', undefined]),
          doublonDe: choisir([null, null, null, 'doublon', undefined]),
          deniveleM: i,
        };
      });
      const tests = Array.from({ length: tirage(7) }, () =>
        testCourse({
          protocole: choisir(['A', 'B', '0']),
          date: choisir(['2026-12-24', JOUR, '2026-12-27']),
          valideHumain: choisir([true, false]),
          dureeS: choisir([450, 720, 900, 2160, Number.NaN]),
        }),
      );
      // Tester la voie journal indépendamment des lots avec test humain valide.
      verifier(efforts);
      verifier(efforts, tests);
      verifier([...efforts].reverse(), [...tests].reverse());
    }
  });
});
