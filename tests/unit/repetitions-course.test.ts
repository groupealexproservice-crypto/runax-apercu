import { describe, expect, it } from 'vitest';
import { allureEssayee, lireNotes, peutRepeter } from '@/lib/performance-lab/repetitions';
import { REPETITION_TEXTE_MAX } from '@/lib/performance-lab/repetitions-bornes';
import { suiteRepetitionsCourse } from '../partages/repetitions-course';
import { stockageJsonDeTest } from '../partages/stockages';

describe('notes d’une répétition', () => {
  it('garde les cases cochées et les mots écrits, sans les espaces autour', () => {
    expect(lireNotes({ 'essai-parcours': 'on', 'essai-allure': 'on', ravitaillement: ' Eau ', bilan: '' })).toEqual({
      notes: { essais: ['allure', 'parcours'], ravitaillement: 'Eau', bilan: '' },
    });
    expect(lireNotes({ bilan: 'Bien' })).toEqual({ notes: { essais: [], ravitaillement: '', bilan: 'Bien' } });
  });

  it('refuse un envoi vide et une note trop longue, comptée en caractères', () => {
    expect(lireNotes({})).toEqual({ vide: true });
    expect(lireNotes({ 'essai-allure': '', ravitaillement: '  ' })).toEqual({ vide: true });
    const longue = '🏃'.repeat(REPETITION_TEXTE_MAX);
    expect(lireNotes({ bilan: longue })).toHaveProperty('notes');
    expect(lireNotes({ bilan: `${longue}a`, ravitaillement: `${longue}a` })).toEqual({
      trop: ['ravitaillement', 'bilan'],
    });
  });
});

describe('sortie qui peut devenir une répétition', () => {
  const sortie = { date: '2027-03-27', sport: 'course' as const, origine: 'fichier' as const };
  it.each([
    [{}, true],
    [{ date: '2027-03-28' }, false],
    [{ sport: 'marche' as const }, false],
    [{ origine: 'strava' as const }, false],
  ])('%j : %s', (change, attendu) => {
    expect(peutRepeter({ date: '2027-03-28' }, { ...sortie, ...change })).toBe(attendu);
  });
});

describe('kilomètres à l’allure visée', () => {
  const course = { distanceM: 10_000, objectifS: 3000 };
  const lire = (secondes: number[], change: { distanceM?: number; dureeS?: number } = {}) =>
    allureEssayee(course, {
      ...{ distanceM: secondes.length * 1000, dureeS: secondes.reduce((a, b) => a + b, 0) },
      ...{ passages: { v: 1, secondes }, ...change },
    });

  it('compte à 2 % près, bornes comprises', () => {
    expect(lire([293, 294, 300, 306, 307])).toEqual({ tenus: 3, mesures: 5, viseeSKm: 300 });
    expect(lire([400, 200])).toMatchObject({ tenus: 0, mesures: 2 });
  });

  it('ne compte rien sans temps visé, sans temps par kilomètre, ou si ces temps ne sont pas ceux de la sortie', () => {
    for (const sans of [{ objectifS: null }, { distanceM: null }]) {
      expect(allureEssayee({ ...course, ...sans }, { distanceM: 5000, dureeS: 1500 })).toBe('sansTemps');
    }
    expect(allureEssayee(course, { distanceM: 5000, dureeS: 1500, passages: null })).toBe('sansPassages');
    expect(lire([])).toBe('sansPassages');
    expect(lire([300, 300], { distanceM: 5000 })).toBe('sansPassages');
    expect(lire([300, 300], { dureeS: 400 })).toBe('sansPassages');
  });
});

describe('JSON', () => suiteRepetitionsCourse(stockageJsonDeTest));
