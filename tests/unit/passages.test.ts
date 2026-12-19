import { describe, expect, it } from 'vitest';
import { salutation, validerPrenom } from '@/lib/domain/comptes';
import { lirePassages, passagesDepuisKilometres } from '@/lib/domain/passages';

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
});
