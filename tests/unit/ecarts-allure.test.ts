/** Écart d'allure proposé par un coach : ce qu'il change, et le retour exact aux allures d'avant. */
import { describe, expect, it } from 'vitest';
import {
  alluresVisees,
  decide,
  intervals,
  retablirAllures,
  seancesTouchees,
  type SeanceFusion,
} from '@/lib/domain/entrainement-fusion';

const AUJOURDHUI = '2026-01-12';
const seance = (localDay: string, targetSecKm: number, status: SeanceFusion['status'] = 'planned'): SeanceFusion => ({
  status,
  localDay,
  blocks: intervals({ count: 2, metres: 1000, recoverySeconds: 90, targetSecKm }),
});
const allures = (seances: readonly SeanceFusion[]) => seances.map(alluresVisees);
/** Passée, du jour, à venir mais faite, puis deux à venir. */
const SEANCES = [
  seance('2026-01-10', 300),
  seance('2026-01-12', 300),
  seance('2026-01-20', 300, 'done'),
  seance('2026-01-21', 300.1),
  seance('2026-01-22', 280),
];

describe('Ce qu’un écart change', () => {
  it('annonce les allures avant et après des seules séances prévues après aujourd’hui', () => {
    expect(seancesTouchees(SEANCES, 3, AUJOURDHUI)).toEqual([
      { index: 3, localDay: '2026-01-21', avant: [300.1, 300.1], apres: [303.1, 303.1] },
      { index: 4, localDay: '2026-01-22', avant: [280, 280], apres: [283, 283] },
    ]);
    expect(seancesTouchees(SEANCES, 3, '2026-01-22')).toEqual([]);
  });

  it('refuse un écart qui ne laisse aucune allure possible', () => {
    expect(() => seancesTouchees([seance('2026-01-20', 60)], -60, AUJOURDHUI)).toThrow(RangeError);
    expect(() => seancesTouchees(SEANCES, Number.NaN, AUJOURDHUI)).toThrow(RangeError);
  });

  it('l’acceptation applique exactement ce qui était annoncé', () => {
    const suivant = decide(
      { id: 'p', version: 4, sessions: SEANCES },
      { planId: 'p', version: 4, deltaSecKm: 0.2 },
      true,
      AUJOURDHUI,
    );
    const annonce = seancesTouchees(SEANCES, 0.2, AUJOURDHUI);
    expect(suivant.version).toBe(5);
    for (const { index, apres } of annonce)
      expect(alluresVisees(suivant.sessions[index] as SeanceFusion)).toEqual(apres);
    expect(allures(suivant.sessions.slice(0, 3))).toEqual(allures(SEANCES.slice(0, 3)));
  });
});

describe('Le retour aux allures d’avant', () => {
  const touchees = seancesTouchees(SEANCES, 0.2, AUJOURDHUI);
  const apres = decide(
    { id: 'p', version: 1, sessions: SEANCES },
    { planId: 'p', version: 1, deltaSecKm: 0.2 },
    true,
    AUJOURDHUI,
  ).sessions;

  it('rend chaque allure telle qu’elle était, sans arrondi, et ne modifie pas l’objet reçu', () => {
    const avant = structuredClone(apres);
    const { sessions, rendues } = retablirAllures(apres, touchees, AUJOURDHUI);
    expect(sessions).toEqual(SEANCES);
    expect(rendues).toEqual(touchees);
    expect(apres).toEqual(avant);
  });

  it('laisse une séance passée depuis, une séance faite, une séance ajoutée et une séance changée par un écart plus récent', () => {
    const passee = retablirAllures(apres, touchees, '2026-01-21');
    expect(passee.rendues.map(({ index }) => index)).toEqual([4]);
    expect(alluresVisees(passee.sessions[3] as SeanceFusion)).toEqual(touchees[0]?.apres);

    const faite = apres.map((s, i) => (i === 3 ? { ...s, status: 'done' as const } : s));
    expect(retablirAllures(faite, touchees, AUJOURDHUI).rendues.map(({ index }) => index)).toEqual([4]);

    const ajoutee = [...apres, seance('2026-01-25', 250)];
    expect(alluresVisees(retablirAllures(ajoutee, touchees, AUJOURDHUI).sessions[5] as SeanceFusion)).toEqual([
      250, 250,
    ]);

    const recente = decide(
      { id: 'p', version: 2, sessions: apres },
      { planId: 'p', version: 2, deltaSecKm: 5 },
      true,
      AUJOURDHUI,
    ).sessions;
    expect(retablirAllures(recente, touchees, AUJOURDHUI)).toEqual({ sessions: recente, rendues: [] });
  });
});
