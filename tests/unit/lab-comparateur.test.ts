import { describe, expect, it } from 'vitest';
import {
  comparerSorties,
  comparerTests,
  CONSTATS,
  RAISONS_REFUS,
  sortiesProches,
  validerConditions,
  type SortieComparee,
  type TestCompare,
} from '@/lib/performance-lab/comparateur';

const sortie = (champs: Partial<SortieComparee> = {}): SortieComparee => ({
  id: 'b',
  date: '2026-12-10',
  type: 'endurance',
  sport: 'course',
  terrain: 'route',
  distanceM: 10_000,
  dureeS: 3000,
  deniveleM: 40,
  rpe: 5,
  temperatureC: 10,
  vent: 'nul',
  doublonDe: null,
  ...champs,
});
const avant = sortie({ id: 'a', date: '2026-12-01' });
const comparer = (champs: Partial<SortieComparee>) => comparerSorties(avant, sortie(champs));

describe('deux sorties', () => {
  it('se comparent quand tout ce qui compte est connu et proche', () => {
    expect(comparer({})).toMatchObject({ niveau: 'comparables', refus: [], manques: [] });
    expect(comparer({}).ecart).toEqual({ allureSKm: 0, allurePct: 0, effort: 0, constat: 'rien-de-net' });
  });

  const refusees = {
    'meme-sortie': { doublonDe: 'a' },
    sport: { sport: 'marche' },
    type: { type: 'fractionne' },
    distance: { distanceM: 10_300 },
    terrain: { terrain: 'sentier' },
    denivele: { deniveleM: 141 },
    temperature: { temperatureC: 19 },
    vent: { vent: 'fort' },
  } as const satisfies Record<(typeof RAISONS_REFUS)[number], Partial<SortieComparee>>;
  it.each(Object.entries(refusees))('ne se comparent pas : %s, et aucun écart n’est donné', (raison, champs) => {
    expect(comparer(champs)).toMatchObject({ niveau: 'non-comparables', refus: [raison], ecart: null });
  });
  it('gardent toutes leurs raisons, et une valeur juste à la limite passe', () => {
    expect(comparer({ terrain: 'sentier', vent: 'fort' }).refus).toEqual(['terrain', 'vent']);
    expect(comparer({ distanceM: 10_200, deniveleM: 142, temperatureC: 18, vent: 'modere' }).refus).toEqual([]);
  });

  it.each([
    ['terrain', { terrain: null }],
    ['denivele', { deniveleM: null }],
    ['temperature', { temperatureC: null }],
    ['vent', { vent: null }],
    ['effort', { rpe: null }],
  ] as const)('ne concluent rien quand il manque : %s', (manque, champs) => {
    expect(comparer(champs)).toMatchObject({ niveau: 'a-completer', refus: [], manques: [manque], ecart: null });
  });
  it('sur deux tapis, ne demandent ni dénivelé, ni température, ni vent', () => {
    const tapis = { terrain: 'tapis', deniveleM: null, temperatureC: null, vent: null } as const;
    expect(comparerSorties(sortie({ ...tapis, id: 'a', date: '2026-12-01' }), sortie(tapis)).niveau).toBe(
      'comparables',
    );
  });

  it('n’annoncent un écart qu’à partir de 2 % d’allure ou de deux points d’effort', () => {
    const constat = (dureeS: number, rpe: number) => comparer({ dureeS, rpe }).ecart?.constat;
    expect([constat(2945, 6), constat(3055, 4)]).toEqual(['rien-de-net', 'rien-de-net']);
    const attendus = {
      'plus-vite-meme-effort': [2940, 5],
      'plus-vite-moins-dur': [2940, 3],
      'plus-vite-plus-dur': [2940, 7],
      'meme-allure-moins-dur': [3000, 3],
      'meme-allure-plus-dur': [3000, 7],
      'plus-lent-meme-effort': [3060, 5],
      'plus-lent-moins-dur': [3060, 3],
      'plus-lent-plus-dur': [3060, 7],
    } as const satisfies Record<Exclude<(typeof CONSTATS)[number], 'rien-de-net'>, readonly [number, number]>;
    for (const [code, [dureeS, rpe]] of Object.entries(attendus)) expect(constat(dureeS, rpe)).toBe(code);
  });

  it('donnent le même résultat dans les deux sens, même le même jour et à la limite', () => {
    const paires = [
      [avant, sortie({ dureeS: 2900 })],
      [sortie({ id: 'x' }), sortie({ id: 'y', dureeS: 2900 })],
      [sortie({ id: 'x', distanceM: 9800 }), sortie({ id: 'y', distanceM: 10_000 })],
    ] as const;
    for (const [une, autre] of paires) expect(comparerSorties(autre, une)).toEqual(comparerSorties(une, autre));
  });

  it('se proposent sans doublon ni sortie écartée, les plus récentes d’abord', () => {
    const journal = [
      avant,
      sortie({ id: 'c', date: '2026-12-05', vent: null }),
      sortie({ id: 'd', date: '2026-12-08' }),
      sortie({ id: 'copie', date: '2026-12-08', doublonDe: 'd' }),
      sortie({ id: 'e', terrain: 'piste' }),
    ];
    expect(sortiesProches(avant, journal).map(({ id }) => id)).toEqual(['d', 'c']);
    expect(sortiesProches(avant, journal, 1).map(({ id }) => id)).toEqual(['d']);
  });
});

describe('deux tests', () => {
  const test = (champs: Partial<TestCompare> = {}): TestCompare => ({
    id: 't2',
    protocole: '10km',
    date: '2026-12-10',
    distanceM: 10_000,
    dureeS: 2400,
    contexte: '',
    valideHumain: true,
    ...champs,
  });
  const premier = test({ id: 't1', date: '2026-10-10' });
  it.each([
    ['meme-test', { id: 't1' }],
    ['protocole', { protocole: 'cooper' }],
    ['format', { distanceM: 9000, dureeS: 2000 }],
  ] as const)('ne se comparent pas : %s', (refus, champs) => {
    expect(comparerTests(premier, test(champs))).toMatchObject({ refus, ecart: null });
  });
  it('au protocole libre, ne se comparent jamais', () => {
    const libre = { protocole: 'autre' };
    expect(comparerTests({ ...premier, ...libre }, test(libre))).toMatchObject({
      refus: 'protocole-libre',
      ecart: null,
    });
  });
  it('à distance égale, comparent le temps ; à temps égal, la distance', () => {
    expect(comparerTests(test({ dureeS: 2340 }), premier).ecart).toEqual({
      sur: 'temps',
      vitessePct: 2.6,
      sens: 'mieux',
    });
    const cooper = { protocole: 'cooper', dureeS: 720 };
    const [ancien, recent] = [
      { ...premier, ...cooper, distanceM: 3000 },
      { ...cooper, distanceM: 2850 },
    ];
    expect(comparerTests(ancien, test(recent)).ecart).toEqual({ sur: 'distance', vitessePct: -5, sens: 'moins-bien' });
    expect(comparerTests(premier, test({ dureeS: 2370 })).ecart?.sens).toBe('habituel');
  });
});

describe('conditions d’une sortie', () => {
  const lire = (temperature: string, vent = '') => validerConditions({ temperature, vent }, 'fr');
  it('un champ vide n’est pas zéro degré, et un vent inconnu reste vide', () => {
    expect(lire('  ')).toEqual({ ok: true, valeur: { temperatureC: null, vent: null } });
    expect(lire('0', 'modere')).toEqual({ ok: true, valeur: { temperatureC: 0, vent: 'modere' } });
    expect(lire('−5', 'tempete')).toEqual({ ok: true, valeur: { temperatureC: -5, vent: null } });
    const zero = lire('-0');
    expect(zero.ok && Object.is(zero.valeur.temperatureC, 0)).toBe(true);
  });
  it.each(['51', '-41', '12,5', 'froid', '1e1'])('refuse « %s »', (temperature) => {
    expect(lire(temperature)).toMatchObject({ ok: false, erreurs: [{ champ: 'temperature' }] });
  });
});
