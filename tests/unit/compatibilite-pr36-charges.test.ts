import { describe, expect, it } from 'vitest';
import { chargeComparable, chargeCumulee, chargeSeance } from '@/lib/domain/charge';
import { acwrDe, chargeRecente, monotonieDe, semainesDe } from '@/lib/domain/fenetres';
import { syntheseHebdo } from '@/lib/domain/pilotage';
import { chargeFenetre, lireChargeFenetre } from '@/lib/intelligence/charge-interne';
import { envelopperSemaineDomaine } from '@/lib/science';

const JOUR = '2026-12-26';

function seance(
  date: string,
  extra: Partial<{ rpe: number | null; dureeS: number; sport: 'course' | 'marche'; distanceM: number }> = {},
) {
  return {
    date,
    distanceM: extra.distanceM ?? 5000,
    dureeS: extra.dureeS ?? 1800,
    rpe: extra.rpe === undefined ? 5 : extra.rpe,
    doublonDe: null,
    sport: extra.sport ?? ('course' as const),
  };
}

describe('compatibilité PR 39 × PR 36 — charges, durées, persisté', () => {
  it('aligne chargeCumulee du domaine et lireChargeFenetre de l’Intelligence', () => {
    const jeux = [
      [],
      [{ rpe: 5, dureeS: 1800 }],
      [{ rpe: 5 }],
      [{ rpe: null, dureeS: 1800 }],
      [
        { rpe: 7, dureeS: 2400 },
        { rpe: null, dureeS: 2400 },
      ],
    ];
    for (const jeu of jeux) {
      const domaine = chargeCumulee(jeu);
      const intel = lireChargeFenetre(jeu);
      expect(intel).toMatchObject({
        valeur: domaine.valeur,
        etat: domaine.etat,
        connues: domaine.connues,
        inconnues: domaine.inconnues,
      });
      expect(chargeFenetre(jeu)).toBe(chargeComparable(jeu));
    }
  });

  it('refuse une durée absente : 30 min à RPE 5 font 150, jamais 5', () => {
    expect(chargeSeance(5, 1800)).toBe(150);
    expect(chargeCumulee([{ rpe: 5 }])).toMatchObject({ valeur: null, etat: 'indisponible' });
    expect(chargeComparable([{ rpe: 5 }])).toBeNull();
    expect(chargeFenetre([{ rpe: 5 }])).toBeNull();
  });

  it('n’écrit plus un zéro de charge dans semainesDe quand le RPE manque', () => {
    const semaines = semainesDe(
      [seance('2026-12-24', { rpe: 7, dureeS: 2400 }), seance('2026-12-22', { rpe: null, dureeS: 2400 })],
      JOUR,
      1,
    );
    expect(semaines[0]).toMatchObject({ charge: 280, chargeEtat: 'partielle', sansRpe: 1 });
    expect(
      chargeRecente(
        [seance('2026-12-24', { rpe: 7, dureeS: 2400 }), seance('2026-12-22', { rpe: null, dureeS: 2400 })],
        JOUR,
      ),
    ).toBeNull();
    expect(envelopperSemaineDomaine(semaines[0]!)).toMatchObject({ valeur: 280, etat: 'partielle' });
  });

  it('distingue semaine vide, indisponible et complète', () => {
    expect(semainesDe([], JOUR, 1)[0]).toMatchObject({ charge: null, chargeEtat: 'vide', seances: 0 });
    expect(semainesDe([seance(JOUR, { rpe: null })], JOUR, 1)[0]).toMatchObject({
      charge: null,
      chargeEtat: 'indisponible',
    });
    expect(semainesDe([seance(JOUR, { rpe: 5, dureeS: 1800 })], JOUR, 1)[0]).toMatchObject({
      charge: 150,
      chargeEtat: 'complete',
    });
  });

  it('bloque monotonie et ACWR si une charge de jour est incomplète', () => {
    const incompletes = [
      seance('2026-12-20', { rpe: 5 }),
      seance('2026-12-21', { rpe: null }),
      seance('2026-12-22', { rpe: 5 }),
      seance('2026-12-23', { rpe: 5 }),
    ];
    expect(monotonieDe(incompletes, JOUR)).toMatchObject({ code: 'donnees-incompletes', monotonie: null });
    expect(acwrDe(incompletes, JOUR).ok).toBe(false);
  });

  it('écrit une charge nulle quand la semaine n’est pas comparable, sans convertir un zéro historique', () => {
    const une = syntheseHebdo([{ date: JOUR, rpe: 6, dureeS: 1800, doublonDe: null, ressenti: '', notes: '' }], JOUR);
    expect(une).toMatchObject({ suffisant: false, charge: null, chargeEtat: 'complete', seancesRpe: 1 });

    const partielle = syntheseHebdo(
      [
        { date: JOUR, rpe: 6, dureeS: 1800, doublonDe: null, ressenti: '', notes: '' },
        { date: '2026-12-25', rpe: 5, dureeS: 1800, doublonDe: null, ressenti: '', notes: '' },
        { date: '2026-12-24', rpe: null, dureeS: 1800, doublonDe: null, ressenti: '', notes: '' },
      ],
      JOUR,
    );
    expect(partielle.suffisant).toBe(false);
    expect(partielle.charge).toBeNull();
    expect(partielle.chargeEtat).toBe('partielle');

    const complete = syntheseHebdo(
      [
        { date: JOUR, rpe: 6, dureeS: 1800, doublonDe: null, ressenti: '', notes: '' },
        { date: '2026-12-25', rpe: 4, dureeS: 1800, doublonDe: null, ressenti: '', notes: '' },
      ],
      JOUR,
    );
    expect(complete).toMatchObject({ suffisant: true, charge: 300, chargeEtat: 'complete' });
  });
});
