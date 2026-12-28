import { describe, expect, it } from 'vitest';
import { signauxPrudents, type EntreeSignaux } from '../../lib/intelligence/risque';
import { allureRalentie } from '../../lib/performance-lab/signaux';

const neutre: EntreeSignaux = {
  chargeRecente: null,
  chargePrecedente: null,
  seancesRpeEleve: 0,
  fatigueDeclaree: null,
  joursJournal: 28,
  acwr: null,
  joursSansSeance: null,
  monotonie: null,
  allureRalentie: null,
};

describe('Risk Monitor : abstention sur une entrée inexploitable', () => {
  it.each([Infinity, -Infinity, NaN, -1])('refuse toute charge non finie ou négative (%s)', (charge) => {
    expect(signauxPrudents({ ...neutre, chargeRecente: charge, chargePrecedente: 100 })).toEqual([]);
    expect(signauxPrudents({ ...neutre, chargeRecente: 200, chargePrecedente: charge })).toEqual([]);
  });

  it.each([Infinity, -Infinity, NaN, -1, 2.5])('refuse un nombre de séances élevé invalide (%s)', (n) => {
    expect(signauxPrudents({ ...neutre, seancesRpeEleve: n })).toEqual([]);
  });

  it.each([Infinity, -Infinity, NaN, 0, 6, 4.5])('refuse une fatigue hors des choix du bilan (%s)', (fatigue) => {
    expect(signauxPrudents({ ...neutre, fatigueDeclaree: fatigue })).toEqual([]);
  });

  it.each([Infinity, -Infinity, NaN, -1, 12.5])('refuse une durée calendaire invalide (%s)', (jours) => {
    expect(signauxPrudents({ ...neutre, joursJournal: jours })).toEqual([]);
    expect(signauxPrudents({ ...neutre, joursSansSeance: jours })).toEqual([]);
  });

  it.each([Infinity, -Infinity, NaN, -1])('refuse les ratios non finis ou négatifs (%s)', (ratio) => {
    expect(signauxPrudents({ ...neutre, acwr: ratio, monotonie: ratio })).toEqual([]);
  });

  it('garde les signaux indépendants et les seuils existants', () => {
    expect(signauxPrudents({ ...neutre, chargeRecente: 130, chargePrecedente: 100, acwr: 1.5 })).toEqual([]);
    expect(signauxPrudents({ ...neutre, chargeRecente: 0, chargePrecedente: 0 })).toEqual([]);
    const signaux = signauxPrudents({
      ...neutre,
      joursJournal: 27,
      chargeRecente: 131,
      chargePrecedente: 100,
      fatigueDeclaree: 4,
      seancesRpeEleve: 2,
      acwr: 1.51,
      joursSansSeance: 10,
      monotonie: 2,
      allureRalentie: true,
    });
    expect(signaux.map((s) => s.code)).toEqual([
      'historique-court',
      'charge-hausse',
      'rpe-eleve',
      'fatigue-declaree',
      'acwr-eleve',
      'reprise-apres-interruption',
      'monotonie-elevee',
      'allure-ralentie',
    ]);
    expect(signaux.every((s) => s.diagnostic === false && s.texte !== '' && s.texteEn !== '')).toBe(true);
    expect(signauxPrudents({ ...neutre, fatigueDeclaree: 6, seancesRpeEleve: 2 }).map((s) => s.code)).toEqual([
      'rpe-eleve',
    ]);
  });
});

describe('allure comparable : calculs représentables', () => {
  const avant = [
    { date: '2026-12-10', distanceM: 10_000, dureeS: 3000 },
    { date: '2026-12-12', distanceM: 10_000, dureeS: 3000 },
  ];
  const recent = [
    { date: '2026-12-22', distanceM: 10_000, dureeS: 3400 },
    { date: '2026-12-24', distanceM: 10_000, dureeS: 3400 },
  ];
  const jour = '2026-12-26';

  it('ne transforme pas une division débordante en ralentissement', () => {
    expect(
      allureRalentie(
        [...avant, ...recent.map((s) => ({ ...s, distanceM: Number.MIN_VALUE, dureeS: Number.MAX_VALUE }))],
        jour,
      ),
    ).toBeNull();
  });

  it('ne transforme pas une division sous-fluante en allure nulle comparable', () => {
    expect(
      allureRalentie(
        [...avant, ...recent.map((s) => ({ ...s, distanceM: Number.MAX_VALUE, dureeS: Number.MIN_VALUE }))],
        jour,
      ),
    ).toBeNull();
  });

  it('compare deux médianes positives finies sans débordement de leur somme', () => {
    const grands = [
      ...avant.map((s) => ({ ...s, distanceM: 1, dureeS: Number.MAX_VALUE * 0.65 })),
      ...recent.map((s) => ({ ...s, distanceM: 1, dureeS: Number.MAX_VALUE * 0.85 })),
    ];
    expect(allureRalentie(grands, jour)).toBe(true);
    expect(allureRalentie([...avant, ...recent], jour)).toBe(true);
  });
});
