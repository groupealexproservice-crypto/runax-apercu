import { describe, expect, it } from 'vitest';
import { conflitsDeSaison, estSeanceDure, semaineDAvant } from '@/lib/domain/saison';

const course = (date: string, priorite: 'A' | 'B' | 'C' = 'A', id = `${priorite}-${date}`) => ({ id, date, priorite });
const seance = (date: string, dure: boolean | null = true, id = `s-${date}`) => ({ id, date, dure });
const lire = (conflits: ReturnType<typeof conflitsDeSaison<ReturnType<typeof course>, ReturnType<typeof seance>>>) =>
  conflits.map((c) => [
    c.regle,
    c.date,
    ...c.courses.map((x) => x.id),
    ...(c.regle === 'memeJour' ? [] : c.seances.map((x) => x.id)),
  ]);

describe('conflits de la saison', () => {
  it('sans course, ou sans séance dure autour d’elle, rien à dire', () => {
    expect(conflitsDeSaison([], [seance('2027-02-06')])).toEqual([]);
    expect(conflitsDeSaison([course('2027-02-07')], [])).toEqual([]);
    const autour = ['2027-02-05', '2027-02-08'].map((date) => seance(date));
    expect(conflitsDeSaison([course('2027-02-07')], autour)).toEqual([]);
  });

  it('plusieurs courses le même jour : une seule ligne, avec chacune', () => {
    const courses = [
      course('2027-02-07', 'B', 'x'),
      course('2027-02-14', 'A', 'seule'),
      course('2027-02-07', 'C', 'y'),
    ];
    expect(lire(conflitsDeSaison(courses, []))).toEqual([['memeJour', '2027-02-07', 'x', 'y']]);
  });

  it('une séance dure la veille compte pour une course A, pas pour une B ni une C', () => {
    const veille = [seance('2027-02-06')];
    expect(lire(conflitsDeSaison([course('2027-02-07', 'A', 'a')], veille))).toEqual([
      ['veille', '2027-02-06', 'a', 's-2027-02-06'],
    ]);
    for (const priorite of ['B', 'C'] as const) {
      expect(conflitsDeSaison([course('2027-02-07', priorite)], veille)).toEqual([]);
    }
    // Une course B le même jour que la A n'est pas nommée pour la veille.
    const deux = [course('2027-02-07', 'B', 'b'), course('2027-02-07', 'A', 'a')];
    expect(lire(conflitsDeSaison(deux, veille))).toEqual([
      ['veille', '2027-02-06', 'a', 's-2027-02-06'],
      ['memeJour', '2027-02-07', 'b', 'a'],
    ]);
  });

  it('une séance dure le jour d’une course compte pour toute priorité', () => {
    const duJour = [seance('2027-02-07', true, 'un'), seance('2027-02-07', true, 'deux')];
    expect(lire(conflitsDeSaison([course('2027-02-07', 'C', 'c')], duJour))).toEqual([
      ['jour', '2027-02-07', 'c', 'un', 'deux'],
    ]);
  });

  it('une séance facile, ou dont la nature n’est pas gardée, n’entre dans aucune règle', () => {
    const autour = [seance('2027-02-06', false), seance('2027-02-07', null), seance('2027-02-06', null)];
    expect(conflitsDeSaison([course('2027-02-07')], autour)).toEqual([]);
  });

  it('la veille se lit au calendrier : 29 février, 1er janvier et changements d’heure', () => {
    for (const [jour, veille] of [
      ['2028-03-01', '2028-02-29'],
      ['2027-03-01', '2027-02-28'],
      ['2027-01-01', '2026-12-31'],
      ['2027-03-15', '2027-03-14'],
      ['2027-11-08', '2027-11-07'],
      ['2027-03-29', '2027-03-28'],
    ] as const) {
      expect(lire(conflitsDeSaison([course(jour, 'A', 'a')], [seance(veille)]))).toEqual([
        ['veille', veille, 'a', `s-${veille}`],
      ]);
    }
  });

  it('dure : répétitions, seuil, côtes et sortie longue ; ni footing, ni repos', () => {
    const types = ['footing', 'fractionne', 'seuil', 'cotes', 'sortie-longue', 'repos'] as const;
    expect(types.filter(estSeanceDure)).toEqual(['fractionne', 'seuil', 'cotes', 'sortie-longue']);
  });
});

describe('semaine d’avant une course', () => {
  const seances = [
    seance('2027-01-30', true, 'trop-tot'),
    seance('2027-01-31', false, 'premier-jour'),
    seance('2027-02-03', null, 'sans-nature'),
    seance('2027-02-06', true, 'veille'),
    seance('2027-02-07', true, 'jour-meme'),
  ];

  it('va du septième jour d’avant à la veille, bornes comprises', () => {
    expect(semaineDAvant('2027-02-07', seances, '2027-01-10')).toEqual({
      ...{ debut: '2027-01-31', fin: '2027-02-06', entamee: false, dures: 1 },
      seances: seances.slice(1, 4),
    });
  });

  it('entamée, elle ne garde que ce qui reste à faire', () => {
    expect(semaineDAvant('2027-02-07', seances, '2027-01-31')).toMatchObject({ entamee: false });
    expect(semaineDAvant('2027-02-07', seances, '2027-02-04')).toMatchObject({
      ...{ entamee: true, dures: 1 },
      seances: [{ id: 'veille' }],
    });
  });

  it('le jour même et après, il n’y a plus de semaine d’avant', () => {
    expect(semaineDAvant('2027-02-07', seances, '2027-02-07')).toBeNull();
    expect(semaineDAvant('2027-02-07', seances, '2027-02-08')).toBeNull();
  });
});
