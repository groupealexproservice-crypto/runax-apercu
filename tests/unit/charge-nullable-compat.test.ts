import { describe, expect, it } from 'vitest';
import { syntheseHebdo } from '@/lib/domain/pilotage';
import { assemblerIntelligence } from '@/lib/intelligence/moteur';
import { libelleChargeEtat } from '@/lib/science/libelles';
import { scorePerformance } from '@/lib/intelligence/performance-score';

const JOUR = '2026-12-26';

describe('compatibilité charge nulle et charge inconnue', () => {
  it('distingue un zéro Foster réel d’une charge inconnue', () => {
    const zeroReel = syntheseHebdo(
      [
        { date: JOUR, rpe: 1, dureeS: 1, doublonDe: null, ressenti: '', notes: '' },
        { date: '2026-12-25', rpe: 1, dureeS: 1, doublonDe: null, ressenti: '', notes: '' },
      ],
      JOUR,
    );
    expect(zeroReel).toMatchObject({ suffisant: true, charge: 0, chargeEtat: 'complete' });

    const inconnue = syntheseHebdo(
      [{ date: JOUR, rpe: 6, dureeS: 1800, doublonDe: null, ressenti: '', notes: '' }],
      JOUR,
    );
    expect(inconnue).toMatchObject({ suffisant: false, charge: null });
    expect(inconnue.charge).not.toBe(0);
  });

  it('n’affiche pas une charge nulle comme un total comparable, et garde 0 quand il est réel', () => {
    expect(libelleChargeEtat(null, 'indisponible', 'fr')).toBe('charge indisponible');
    expect(libelleChargeEtat(0, 'complete', 'fr')).toBe('0');
    expect(libelleChargeEtat(0, 'partielle', 'fr')).toBe('0 (charge partielle connue)');
  });

  it('laisse le score indisponible si une durée manque, sans renormaliser', () => {
    const seances = ['2026-12-10', '2026-12-12', '2026-12-14', '2026-12-20', '2026-12-22', '2026-12-24'].map(
      (date) => ({
        date,
        distanceM: 8000,
        dureeS: 2400,
        rpe: 6,
        doublonDe: null,
        sport: 'course',
      }),
    );
    const complet = scorePerformance(seances, JOUR);
    expect(complet.valeur).not.toBeNull();
    const sansDuree = seances.map((s, i) => (i === 5 ? { ...s, dureeS: undefined } : s));
    const score = scorePerformance(sansDuree, JOUR);
    expect(score.valeur).toBeNull();
    expect(score.etat).toBe('indisponible');
    expect(score.confiance).toBe('insuffisante');
  });

  it('assemble les moteurs sans traiter une charge partielle comme comparable', () => {
    const instantane = assemblerIntelligence({
      aujourdhui: JOUR,
      sorties: [
        {
          date: '2026-12-24',
          distanceM: 8000,
          dureeS: 2400,
          rpe: 5,
          doublonDe: null,
          sport: 'course',
          origine: 'saisie',
        },
        {
          date: '2026-12-25',
          distanceM: 8000,
          dureeS: 2400,
          rpe: null,
          doublonDe: null,
          sport: 'course',
          origine: 'saisie',
        },
      ],
      accordRecuperation: false,
      bilans: [],
      distanceCibleM: null,
      discipline: null,
      objectif: null,
      versionProfil: null,
      tests: [],
      seancesManquees: 0,
    });
    expect(instantane.charge7Etat).toBe('partielle');
    expect(instantane.adaptation.code).toBe('indisponible');
    expect(instantane.score.valeur).toBeNull();
  });
});
