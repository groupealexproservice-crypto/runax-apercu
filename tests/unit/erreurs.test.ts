/** Ce qu'un journal dit d'une erreur : son nom et son code, jamais une valeur. */
import { describe, expect, it } from 'vitest';
import { natureDe } from '@/lib/serveur/erreurs';

describe('nature d’une erreur', () => {
  it('garde le nom et un code qui en a la forme', () => {
    expect(natureDe(Object.assign(new Error('ana@example.test existe déjà'), { code: '23505' }))).toBe('Error 23505');
    expect(natureDe(new TypeError('distance 5000'))).toBe('TypeError');
  });

  it('ne recopie ni un code inattendu, ni ce qui n’est pas une erreur', () => {
    expect(natureDe(Object.assign(new Error('x'), { code: 'compte ana@example.test' }))).toBe('Error');
    expect(natureDe(Object.assign(new Error('x'), { code: 42 }))).toBe('Error');
    for (const autre of [null, undefined, 'ana@example.test', 5]) expect(natureDe(autre)).toBe('erreur');
  });
});
