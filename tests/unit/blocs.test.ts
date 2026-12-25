/** Deux périodes d'entraînement côte à côte : des faits, et ce qui empêche de les lire ensemble. */
import { describe, expect, it } from 'vitest';
import { blocsParDefaut, comparerBlocs, validerBlocs, type SeanceDeBloc } from '@/lib/domain/blocs';

const AUJOURDHUI = '2026-12-25';
let rang = 0;
const seance = (date: string, partiel: Partial<SeanceDeBloc> = {}): SeanceDeBloc => ({
  id: `s${(rang += 1)}`,
  date,
  sport: 'course',
  distanceM: 10_000,
  dureeS: 3_600,
  rpe: 4,
  doublonDe: null,
  ...partiel,
});

describe('choix des deux blocs', () => {
  it('propose les quatre dernières semaines finies et les quatre d’avant', () => {
    // Le 25 décembre 2026 est un vendredi : la semaine du 21 n'est pas finie.
    expect(blocsParDefaut(AUJOURDHUI, 4)).toEqual({ debutA: '2026-10-26', debutB: '2026-11-23', semaines: 4 });
  });

  it('ramène chaque début au lundi et refuse un choix impossible', () => {
    const valider = (debutA: string, debutB: string, semaines: string) =>
      validerBlocs({ debutA, debutB, semaines }, AUJOURDHUI, 'fr');
    expect(valider('2026-10-28', '2026-11-29', '4')).toEqual({
      ok: true,
      valeur: { debutA: '2026-10-26', debutB: '2026-11-23', semaines: 4 },
    });
    const champs = (...saisie: [string, string, string]) => {
      const resultat = valider(...saisie);
      return resultat.ok ? [] : resultat.erreurs.map((erreur) => erreur.champ);
    };
    expect(champs('', '2026-11-23', '4')).toEqual(['debutA']);
    expect(champs('2026-10-26', '2026-12-28', '4')).toEqual(['debutB']);
    expect(champs('2026-10-26', '2026-11-23', '13')).toEqual(['semaines']);
    expect(champs('2026-11-02', '2026-11-23', '4')).toEqual(['debutB']);
    expect(champs('2026-11-23', '2026-10-26', '4')).toEqual([]);
  });

  it('range les deux blocs du plus ancien au plus récent', () => {
    const inverses = validerBlocs({ debutA: '2026-11-23', debutB: '2026-10-26', semaines: '4' }, AUJOURDHUI, 'fr');
    expect(inverses).toMatchObject({ ok: true, valeur: { debutA: '2026-10-26', debutB: '2026-11-23' } });
  });
});

describe('lecture de deux blocs', () => {
  const choix = { debutA: '2026-12-07', debutB: '2026-12-14', semaines: 1 };

  it('compte les courses, la plus longue, la charge, les jours sans séance et le temps par effort', () => {
    const { avant, apres, reserves } = comparerBlocs(
      [
        seance('2026-12-07'),
        seance('2026-12-09', { distanceM: 16_000, dureeS: 5_400, rpe: 6 }),
        seance('2026-12-13', { rpe: 9, dureeS: 1_800, distanceM: 5_000 }),
        seance('2026-12-14', { sport: 'marche', distanceM: 4_000, dureeS: 3_000, rpe: 2 }),
        seance('2026-12-20'),
        seance('2026-12-20', { doublonDe: 's5' }),
        seance('2026-12-21'),
      ],
      choix,
      AUJOURDHUI,
    );
    expect(avant).toEqual({
      debut: '2026-12-07',
      fin: '2026-12-13',
      courses: 3,
      distanceM: 31_000,
      dureeCourseS: 10_800,
      plusLongueM: 16_000,
      seances: 3,
      dureeS: 10_800,
      charge: 240 + 540 + 270,
      sansEffort: 0,
      joursSansSeance: 4,
      minutes: { facile: 60, soutenu: 90, dur: 30, inconnu: 0 },
    });
    expect(apres).toMatchObject({ courses: 1, seances: 2, distanceM: 10_000, plusLongueM: 10_000, joursSansSeance: 5 });
    expect(reserves).toEqual([]);
  });

  it('ne donne pas de charge quand plus d’un quart des séances n’ont pas d’effort noté', () => {
    const sans = (n: number) => [
      seance('2026-12-07', { rpe: null }),
      ...Array.from({ length: n }, (_, i) => seance(`2026-12-0${8 + (i % 2)}`)),
      seance('2026-12-15'),
    ];
    expect(comparerBlocs(sans(3), choix, AUJOURDHUI).avant.charge).toBe(3 * 240);
    const incomplet = comparerBlocs(sans(2), choix, AUJOURDHUI);
    expect(incomplet.avant.charge).toBeNull();
    expect(incomplet.reserves).toEqual(['effort-incomplet']);
  });

  it('dit qu’un bloc n’est pas fini, ou qu’il est vide', () => {
    const enCours = { debutA: '2026-12-14', debutB: '2026-12-21', semaines: 1 };
    expect(comparerBlocs([seance('2026-12-15'), seance('2026-12-22')], enCours, AUJOURDHUI).reserves).toEqual([
      'bloc-en-cours',
    ]);
    expect(comparerBlocs([seance('2026-12-15')], choix, AUJOURDHUI).reserves).toEqual(['bloc-vide']);
  });
});
