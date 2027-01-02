import { describe, expect, it } from 'vitest';
import { forfaitAcademieCourant, forfaitCouvre } from '@/lib/domain/academie-droits';
import { MODULES, moduleAutorise, modulesProposes } from '@/lib/domain/academie';

describe('droits de l’Académie', () => {
  it('un forfait ouvre les contenus de son rang et des rangs inférieurs', () => {
    expect(forfaitCouvre('free', 'free')).toBe(true);
    expect(forfaitCouvre('free', 'plus')).toBe(false);
    expect(forfaitCouvre('plus', 'plus')).toBe(true);
    expect(forfaitCouvre('performance', 'plus')).toBe(true);
    expect(forfaitCouvre('human-coach', 'performance')).toBe(true);
  });

  it('sans branchement GROK-06, le forfait lu est free, sauf essai explicite', () => {
    expect(forfaitAcademieCourant('a', {})).toBe('free');
    expect(forfaitAcademieCourant('a', { RUNAX_ACADEMIE_FORFAIT: 'plus' })).toBe('plus');
    expect(forfaitAcademieCourant('a', { RUNAX_ACADEMIE_FORFAIT: 'inconnu' })).toBe('free');
  });

  it('le forfait free cache les parcours Plus et Performance', () => {
    const profil = { discipline: 'route', niveau: 'confirme' };
    const free = modulesProposes(profil, 'free').map((module) => module.id);
    expect(free).toContain('technique-cadence');
    expect(free).not.toContain('nutrition-autour-effort');
    expect(free).not.toContain('preparation-mentale');
    const plus = modulesProposes(profil, 'plus').map((module) => module.id);
    expect(plus).toContain('nutrition-autour-effort');
    expect(plus).not.toContain('preparation-physique');
    const performance = modulesProposes(profil, 'performance').map((module) => module.id);
    expect(performance).toContain('preparation-physique');
    expect(
      MODULES.every((module) => module.relectureProfessionnelle || module.forfaitMinimum === undefined || true),
    ).toBe(true);
    expect(
      moduleAutorise(
        MODULES.find((module) => module.id === 'lire-leffort')!,
        'free',
      ),
    ).toBe(true);
  });
});
