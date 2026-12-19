import { describe, expect, it } from 'vitest';
import { salutation, validerPrenom } from '@/lib/domain/comptes';
import { lirePassages, passagesConcordants, passagesDepuisKilometres } from '@/lib/domain/passages';

describe('salut et prénom', () => {
  it('n’affiche jamais un identifiant : sans prénom, le salut est seulement Bonjour', () => {
    expect(salutation('')).toBe('Bonjour');
    expect(salutation('   ')).toBe('Bonjour');
    expect(salutation(undefined)).toBe('Bonjour');
    expect(salutation('Camille')).toBe('Bonjour, Camille');
  });

  it('accepte un prénom vide ou des lettres, et refuse un identifiant chiffré', () => {
    expect(validerPrenom('')).toEqual({ ok: true, valeur: '' });
    expect(validerPrenom('  Jean-Pierre ')).toEqual({ ok: true, valeur: 'Jean-Pierre' });
    expect(validerPrenom('VTROIS46316').ok).toBe(false);
  });
});

describe('passages au kilomètre', () => {
  it('garde seulement des durées entières, sans coordonnées', () => {
    expect(lirePassages(JSON.stringify({ v: 1, secondes: [312.4, 305] }))).toEqual({
      v: 1,
      secondes: [312, 305],
    });
    expect(lirePassages(JSON.stringify({ v: 1, secondes: [20] }))).toBeNull();
    expect(lirePassages('{"v":1,"secondes":[],"lat":45}')).toBeNull();
  });

  it('refuse un kilomètre sans temps lu dans le fichier', () => {
    expect(passagesDepuisKilometres([{ dureeS: 300 }, { dureeS: null }])).toBeNull();
    expect(passagesDepuisKilometres([{ dureeS: 300 }, { dureeS: 310 }])).toEqual({
      v: 1,
      secondes: [300, 310],
    });
  });

  it('écarte les passages qui ne correspondent plus à la distance ou à la durée', () => {
    const passages = { v: 1 as const, secondes: [300, 310] };
    expect(passagesConcordants(passages, 2400, 700)).toEqual(passages);
    expect(passagesConcordants(passages, 1500, 700)).toBeNull();
    expect(passagesConcordants(passages, 2400, 500)).toBeNull();
  });

  it('garde le passage d’une trace juste sous le kilomètre arrondi', () => {
    const passages = { v: 1 as const, secondes: [300] };
    expect(passagesConcordants(passages, 2000, 700)).toEqual(passages);
    expect(passagesConcordants(passages, 1999, 700)).toEqual(passages);
    expect(passagesConcordants({ v: 1, secondes: [300, 310] }, 2000, 700)).toEqual({
      v: 1,
      secondes: [300, 310],
    });
  });
});
