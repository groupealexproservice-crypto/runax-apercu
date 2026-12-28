import { describe, expect, it } from 'vitest';
import { seancesPlacees } from '@/lib/domain/calendrier-plan';
import { genererPlan } from '@/lib/domain/plan';
import { seancesDuJour, titreDuPlan } from '@/lib/domain/plans-enregistres';
import { conflitsDeSaison, estSeanceDure, semaineDAvant } from '@/lib/domain/saison';
import { PARAMETRES } from '../partages/plans-enregistres';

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

describe('séances d’un plan placé au calendrier', () => {
  const plan = genererPlan(PARAMETRES);
  const enregistre = (id: string, debut?: string) => ({
    ...{ id, creeLe: '2027-01-01T00:00:00.000Z', titre: titreDuPlan(PARAMETRES) },
    plan: { ...plan, ...(debut ? { debut } : {}) },
  });

  it('sans date, aucune ; placé, chacune à son jour, sans les jours de repos', () => {
    expect(seancesPlacees(plan)).toEqual([]);
    const placees = seancesPlacees({ ...plan, debut: '2027-01-04' });
    expect(placees[0]?.date).toBe('2027-01-05');
    expect(placees.some(({ type }) => type === 'repos')).toBe(false);
    expect(placees).toHaveLength(plan.semaines.flatMap((s) => s.seances.filter(({ type }) => type !== 'repos')).length);
  });

  it('la séance du jour vient de chaque plan placé qui en a une, dans la langue de la page', () => {
    const plans = [enregistre('libre'), enregistre('a', '2027-01-04'), enregistre('b', '2027-01-11')];
    expect(seancesDuJour(plans, '2027-01-12', 'fr').map(({ id, seance: { titre } }) => [id, titre])).toEqual([
      ['a', 'Seuil'],
      ['b', 'Seuil'],
    ]);
    expect(seancesDuJour(plans, '2027-01-05', 'en')).toMatchObject([
      { id: 'a', langue: 'en', titre: titreDuPlan(PARAMETRES, 'en'), seance: { titre: 'Threshold' } },
    ]);
    // Un jour sans séance, ou avant la première semaine.
    for (const jour of ['2027-01-04', '2027-01-06', '2026-12-31']) expect(seancesDuJour(plans, jour, 'fr')).toEqual([]);
  });
});
