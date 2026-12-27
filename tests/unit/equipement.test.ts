import { describe, expect, it } from 'vitest';
import { lireKmDejaCourus, lireNomChaussure, usageParPaire } from '@/lib/domain/equipement';
import { suiteEquipement } from '../partages/equipement';
import { stockageJsonDeTest } from '../partages/stockages';
suiteEquipement(stockageJsonDeTest);

describe('règles de l’équipement', () => {
  it('lit un nom et des kilomètres, refuse ce qui est illisible', () => {
    expect(lireNomChaussure('  Bleue   de route ')).toBe('Bleue de route');
    expect([lireNomChaussure('   '), lireNomChaussure('x'.repeat(61))]).toEqual([null, null]);
    expect(['', '12,5', '20000', '20001', '-3', 'abc'].map(lireKmDejaCourus)).toEqual([
      0,
      12_500,
      20_000_000,
      null,
      null,
      null,
    ]);
  });

  it('une même sortie venue de deux sources compte une fois, quelle que soit la copie qui porte la paire', () => {
    const journal = [
      { id: 'a', sport: 'course' as const, distanceM: 10_000, doublonDe: null },
      { id: 'b', sport: 'course' as const, distanceM: 10_020, doublonDe: 'a' },
    ];
    const lien = (sortieId: string, chaussureId: string) => ({ sortieId, chaussureId });
    const unique = { metres: 10_000, sorties: 1 };
    expect([...usageParPaire(journal, [lien('b', 'x')])]).toEqual([['x', unique]]);
    expect([...usageParPaire(journal, [lien('a', 'x'), lien('b', 'x')])]).toEqual([['x', unique]]);
    expect([...usageParPaire(journal, [lien('a', 'x'), lien('b', 'y')])]).toEqual([['x', unique]]);
  });
});
