import { describe, expect, it } from 'vitest';
import { compare, decide, intervals, pace, schedule } from '@/lib/domain/entrainement-fusion';

const blocks = intervals({ count: 2, metres: 1000, recoverySeconds: 90, targetSecKm: 220 });
const laps = [
  { phase: 'work' as const, rep: 1, metres: 1000, seconds: 221 },
  { phase: 'recovery' as const, seconds: 90 },
  { phase: 'work' as const, rep: 2, metres: 1000, seconds: 218 },
];
const sessions = schedule('2026-12-19', [1, 3], Array(2).fill({ status: 'planned' as const, blocks }));
const plan = { id: 'A', version: 1, sessions };
const proposition = { planId: 'A', version: 1, deltaSecKm: 3 };

describe('training.mjs', () => {
  it('allure', () => {
    expect(pace(5000, 1200)).toBe(240);
  });

  it('distance invalide', () => {
    expect(() => pace(0, 10)).toThrow();
  });

  it('sans récupération finale', () => {
    expect(blocks.map((bloc) => bloc.phase)).toEqual(['work', 'recovery', 'work']);
  });

  it('jours', () => {
    expect(sessions.map((session) => session.localDay)).toEqual(['2026-12-21', '2026-12-23']);
  });

  it('date invalide', () => {
    expect(() => schedule('2026-02-30', [1], [])).toThrow();
  });

  it('tours rapides', () => {
    expect(compare(blocks, laps)?.map((ligne) => ligne.deltaSecKm)).toEqual([1, -2]);
  });

  it('tour manquant', () => {
    expect(compare(blocks, laps.slice(1))).toBeNull();
  });

  it('refus', () => {
    expect(decide(plan, proposition, false, '2026-12-20')).toEqual(plan);
  });

  it('historique intact', () => {
    const sortie = decide(plan, proposition, true, '2026-12-21');
    const cibles = sortie.sessions.map((session) => {
      const travail = session.blocks[0];
      return travail?.phase === 'work' ? travail.targetSecKm : null;
    });
    expect(cibles).toEqual([220, 223]);
    const origine = plan.sessions[1]?.blocks[0];
    expect(origine?.phase === 'work' ? origine.targetSecKm : null).toBe(220);
    expect(() => decide(sortie, proposition, true, '2026-12-21')).toThrow();
  });

  it('autre plan', () => {
    expect(() => decide(plan, { ...proposition, planId: 'B' }, true, '2026-12-20')).toThrow();
  });

  it('écarts de la séance 2 × 1 000 m à 5:00/km', () => {
    const prevu = intervals({ count: 2, metres: 1000, recoverySeconds: 90, targetSecKm: 300 });
    const realise = [
      { phase: 'work' as const, rep: 1, metres: 1000, seconds: 290 },
      { phase: 'work' as const, rep: 2, metres: 1000, seconds: 299 },
    ];
    expect(compare(prevu, realise)?.map((ligne) => Math.round(ligne.deltaSecKm))).toEqual([-10, -1]);
  });
});
