import { assemblerIntelligence } from '@/lib/intelligence/moteur';
import { describe, expect, it } from 'vitest';
import { alertesFatigue, chargeSeance } from '@/lib/domain/charge';
import { signauxDeSuivi, syntheseHebdo } from '@/lib/domain/pilotage';
import { lireChargeFenetre } from '@/lib/intelligence/charge-interne';

const fin = '2026-12-26';
function semaine(rpe: number | null, dureeS = 1800) {
  return ['2026-12-24', '2026-12-25', fin].map((date) => ({
    date,
    rpe,
    dureeS,
    doublonDe: null,
    ressenti: '',
    notes: '',
  }));
}

describe('SCI-01 — cohérence des efforts et des charges', () => {
  it.each([null, -1, 0, 11, Infinity, NaN])('écarte le RPE %s des charges et des alertes', (rpe) => {
    const sorties = semaine(rpe);
    expect(chargeSeance(rpe, 1800)).toBeNull();
    expect(lireChargeFenetre(sorties)).toMatchObject({ etat: 'indisponible', comparable: null });
    expect(syntheseHebdo(sorties, fin)).toMatchObject({ suffisant: false, charge: null });
    expect(
      signauxDeSuivi(sorties, fin, false)
        .map((s) => s.code)
        .filter((code) => code.startsWith('rpe-')),
    ).toEqual([]);
  });
  it('conserve les seuils distincts du suivi et des alertes', () => {
    expect(signauxDeSuivi(semaine(7), fin, false).map((s) => s.code)).toContain('rpe-consecutif');
    expect(alertesFatigue(semaine(7), fin)).toEqual([]);
    for (const rpe of [8, 10]) expect(alertesFatigue(semaine(rpe), fin)[0]?.valeurs.seances).toBe(3);
  });
  it('ne franchit pas le seuil de deux séances avec une seule note valide', () => {
    const sorties = [...semaine(8).slice(0, 1), ...semaine(11).slice(1)];
    expect(lireChargeFenetre(sorties)).toMatchObject({ valeur: 240, etat: 'partielle', comparable: null });
    expect(alertesFatigue(sorties, fin)).toEqual([]);
  });
  it('préserve un zéro issu de l’arrondi', () => {
    expect(syntheseHebdo(semaine(1, 1), fin)).toMatchObject({ suffisant: true, charge: 0, chargeEtat: 'complete' });
  });
  it('distingue durée absente, journal vide et charge complète', () => {
    expect(lireChargeFenetre([{ rpe: 5 }]).etat).toBe('indisponible');
    expect(lireChargeFenetre([]).etat).toBe('vide');
    expect(lireChargeFenetre(semaine(5))).toMatchObject({ etat: 'complete', comparable: 450 });
  });
});

it.each([8, 10, 11, Infinity])('Intelligence respecte les bornes du journal pour %s', (rpe) => {
  const lecture = assemblerIntelligence({
    aujourdhui: fin,
    sorties: semaine(rpe).map((s) => ({ ...s, distanceM: 5000, sport: 'course', origine: 'saisie' as const })),
    accordRecuperation: false,
    bilans: [],
    distanceCibleM: null,
    discipline: null,
    objectif: null,
    versionProfil: null,
    tests: [],
    seancesManquees: null,
  });
  expect(lecture.signaux.some((s) => s.code === 'rpe-eleve')).toBe(rpe <= 10);
});
