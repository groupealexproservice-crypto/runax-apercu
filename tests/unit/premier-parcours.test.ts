import { describe, expect, it } from 'vitest';
import { etapePremierParcours, type EnregistrementsPremierParcours } from '@/lib/domain/premier-parcours';

describe('premier parcours athlète', () => {
  it.each([
    [false, false, false, 'profil'],
    [false, false, true, 'profil'],
    [false, true, false, 'profil'],
    [false, true, true, 'profil'],
    [true, false, false, 'sortie'],
    [true, false, true, 'sortie'],
    [true, true, false, 'plan-facultatif'],
    [true, true, true, 'termine'],
  ] as const)('dérive des seuls enregistrements profil=%s sortie=%s plan=%s → %s', (profil, sortie, plan, attendu) => {
    const etat: EnregistrementsPremierParcours = { profil, sortie, plan };
    expect(etapePremierParcours(etat)).toBe(attendu);
    expect(etat).toEqual({ profil, sortie, plan });
  });
});
