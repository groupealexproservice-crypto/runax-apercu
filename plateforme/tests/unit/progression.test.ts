import { describe, expect, it } from 'vitest';
import { genererPlan, marquer } from '@/domain/plan/moteur';
import type { Reponses } from '@/domain/plan/types';
import {
  activites,
  assiduite,
  erreursRecord,
  meilleursRecords,
  regularite,
  volumeParSemaine,
  type Sortie,
} from '@/domain/progression';

const r: Reponses = {
  discipline: 'route',
  objectif: '10km',
  niveau: 'progresser',
  seancesParSemaine: 3,
  joursDisponibles: [1, 3, 6],
  jourSortieLongue: 6,
  reprise: false,
  sansPiste: false,
  debut: '2027-01-04',
};
const base = genererPlan(r, { id: 'p', creeLe: '2027-01-01' });
const [mar, jeu, dim] = base.semaines[0]!.seances;

describe('progression', () => {
  it('sans données, tout est vide', () => {
    expect(activites(null, [])).toEqual([]);
    expect(assiduite(null, '2027-01-10')).toEqual({
      prevues: 0,
      faites: 0,
      manquees: 0,
      taux: null,
    });
    expect(regularite([], '2027-01-10')).toBe(0);
    expect(volumeParSemaine([], '2027-01-10', 4).every((s) => s.minutes === 0)).toBe(true);
  });

  it('compte les séances faites et l’assiduité', () => {
    let p = marquer(base, mar!.id, 'faite', '2027-01-08');
    p = marquer(p, jeu!.id, 'manquee', '2027-01-08');
    const a = assiduite(p, '2027-01-08');
    expect(a).toEqual({ prevues: 2, faites: 1, manquees: 1, taux: 0.5 });
    const acts = activites(p, []);
    expect(acts).toHaveLength(1);
    expect(acts[0]!.minutes).toBe(mar!.dureeMin);
  });

  it('une sortie importée remplace la séance faite du même jour', () => {
    const p = marquer(base, dim!.id, 'faite', '2027-01-10');
    const sortie: Sortie = {
      id: 's',
      date: dim!.date,
      distanceM: 12000,
      dureeS: 3900,
      denivelePositifM: 40,
    };
    const acts = activites(p, [sortie]);
    expect(acts).toHaveLength(1);
    expect(acts[0]!.origine).toBe('import');
    const v = volumeParSemaine(acts, '2027-01-10', 2);
    expect(v.at(-1)).toEqual({ lundi: '2027-01-04', minutes: 65, km: 12, activites: 1 });
  });

  it('la régularité ignore une semaine en cours encore vide', () => {
    const acts = [
      { date: '2026-12-22', minutes: 30, km: null, origine: 'plan' as const },
      { date: '2026-12-29', minutes: 30, km: null, origine: 'plan' as const },
    ];
    expect(regularite(acts, '2027-01-05')).toBe(2);
    expect(regularite(acts, '2027-01-12')).toBe(0);
  });

  it('garde le meilleur temps par épreuve, dans l’ordre des distances', () => {
    const recs = meilleursRecords([
      { id: 'a', epreuve: '10km', secondes: 2900, date: '2026-05-01' },
      { id: 'b', epreuve: '10km', secondes: 2800, date: '2026-09-01' },
      { id: 'c', epreuve: '5km', secondes: 1400, date: '2026-06-01' },
    ]);
    expect(recs.map((x) => x.id)).toEqual(['c', 'b']);
  });

  it('valide un record saisi', () => {
    expect(
      erreursRecord({ epreuve: '5km', secondes: 1500, date: '2026-01-01' }, '2027-01-01'),
    ).toEqual([]);
    expect(
      erreursRecord({ epreuve: '5km', secondes: 300, date: '2026-01-01' }, '2027-01-01'),
    ).not.toEqual([]);
    expect(
      erreursRecord({ epreuve: '5km', secondes: 1500, date: '2028-01-01' }, '2027-01-01'),
    ).not.toEqual([]);
  });
});
