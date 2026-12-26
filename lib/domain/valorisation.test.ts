import { describe, expect, it } from 'vitest';
import { actifsInitiaux, bilanValorisation } from './valorisation';

describe('bilanValorisation', () => {
  it('ne transforme pas les inconnues en valeur acquise', () => {
    expect(bilanValorisation(actifsInitiaux)).toEqual({
      construits: 4, techniques: 0, juridiques: 0, chiffres: 0, coutCentimes: null,
    });
  });
  it('refuse les identifiants dupliqués', () => {
    expect(() => bilanValorisation([actifsInitiaux[0], actifsInitiaux[0]])).toThrow();
  });
  it('exclut les actifs non construits et les coûts sans preuve', () => {
    const actif = { ...actifsInitiaux[0], coutCentimes: 10000 };
    expect(bilanValorisation([actif]).coutCentimes).toBeNull();
    expect(bilanValorisation([{ ...actif, construit: false, preuveCout: 'C1', preuveTechnique: 'T1' }]).coutCentimes).toBeNull();
    expect(bilanValorisation([{ ...actif, preuveCout: 'C1', preuveTechnique: 'T1' }]).coutCentimes).toBe(10000);
  });
});
