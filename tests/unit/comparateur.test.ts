/** Deux sorties côte à côte : ce qui empêche de les comparer passe avant ce qui les distingue. */
import { describe, expect, it } from 'vitest';
import { comparerSorties, sortiesComparables, type SortieComparee } from '@/lib/domain/comparateur';

const sortie = (partiel: Partial<SortieComparee>): SortieComparee => ({
  id: 'a',
  date: '2026-10-01',
  type: 'facile',
  sport: 'course',
  terrain: 'route',
  distanceM: 10_000,
  dureeS: 3_300,
  deniveleM: 40,
  fcMoyenne: 148,
  rpe: 4,
  passages: null,
  doublonDe: null,
  temperatureC: 12,
  vent: 'nul',
  ...partiel,
});
const plusTard = (partiel: Partial<SortieComparee> = {}) => sortie({ id: 'b', date: '2026-12-01', ...partiel });
const refus = (partiel: Partial<SortieComparee>) => comparerSorties(sortie({}), plusTard(partiel)).refus;

describe('deux sorties sont-elles comparables ?', () => {
  it('oui, faites de la même façon dans des conditions proches', () => {
    expect(comparerSorties(sortie({}), plusTard({}))).toMatchObject({ niveau: 'comparables', refus: [], reserves: [] });
  });

  it('non, et l’écran dit pourquoi : chaque raison a la sienne', () => {
    expect(refus({ sport: 'marche' })).toEqual(['sport']);
    expect(refus({ type: 'fractionne' })).toEqual(['type']);
    expect(refus({ distanceM: 11_200 })).toEqual(['distance']);
    expect(refus({ distanceM: 10_900 })).toEqual([]);
    // Dix pour cent de la plus courte des deux.
    expect(refus({ distanceM: 11_050 })).toEqual(['distance']);
    expect(refus({ terrain: 'sentier' })).toEqual(['terrain']);
    expect(refus({ deniveleM: 150 })).toEqual(['denivele']);
    expect(refus({ deniveleM: 130 })).toEqual([]);
    expect(refus({ temperatureC: 21 })).toEqual(['temperature']);
    expect(refus({ temperatureC: 20 })).toEqual([]);
    expect(refus({ vent: 'fort' })).toEqual(['vent']);
    expect(refus({ vent: 'modere' })).toEqual([]);
    expect(refus({ doublonDe: 'a' })).toEqual(['meme-sortie']);
    expect(comparerSorties(sortie({}), sortie({})).refus).toEqual(['meme-sortie']);
    expect(refus({ terrain: 'tapis', type: 'tempo' })).toEqual(['type', 'terrain']);
  });

  it('ne conclut pas quand elles ne se comparent pas, même si l’allure est bien meilleure', () => {
    const comparaison = comparerSorties(sortie({}), plusTard({ terrain: 'piste', dureeS: 2_700 }));
    expect(comparaison).toMatchObject({ niveau: 'non-comparables', constat: null });
    expect(comparaison.ecarts.allurePct).toBeCloseTo(-18.2, 1);
  });

  it('avec réserve, quand une information manque', () => {
    const reserves = (partiel: Partial<SortieComparee>) => comparerSorties(sortie({}), plusTard(partiel)).reserves;
    expect(reserves({ terrain: null })).toEqual(['terrain-inconnu']);
    expect(reserves({ deniveleM: null })).toEqual(['denivele-inconnu']);
    expect(reserves({ temperatureC: null })).toEqual(['temperature-inconnue']);
    expect(reserves({ passages: { v: 1, secondes: Array.from({ length: 10 }, () => 300) } })).toEqual([
      'pauses-comprises',
    ]);
    expect(comparerSorties(sortie({}), plusTard({ terrain: null })).niveau).toBe('avec-reserve');
  });

  it('ne demande pas le dénivelé d’une piste ou d’un tapis, ni la météo d’un tapis', () => {
    const tapis = { terrain: 'tapis' as const, deniveleM: null, temperatureC: null, vent: null };
    expect(comparerSorties(sortie(tapis), plusTard(tapis))).toMatchObject({ niveau: 'comparables', reserves: [] });
    const piste = { terrain: 'piste' as const, deniveleM: null };
    expect(comparerSorties(sortie(piste), plusTard(piste)).reserves).toEqual([]);
  });
});

describe('ce que dit l’écart', () => {
  const constat = (partiel: Partial<SortieComparee>, avant: Partial<SortieComparee> = {}) =>
    comparerSorties(sortie(avant), plusTard(partiel)).constat;

  it('range les deux sorties par date, dans quelque ordre qu’on les donne', () => {
    const comparaison = comparerSorties(plusTard({ dureeS: 3_100 }), sortie({}));
    expect([comparaison.avant.id, comparaison.apres.id]).toEqual(['a', 'b']);
    expect(comparaison.ecarts.allureSKm).toBe(-20);
  });

  it('appelle « variation habituelle » un écart qu’on voit d’un jour à l’autre', () => {
    expect(constat({ dureeS: 3_240, fcMoyenne: 143 })).toBe('rien-de-net');
    expect(constat({ dureeS: 3_230 })).toBe('plus-vite-meme-effort');
  });

  it('lit l’allure avec l’effort, jamais seule', () => {
    expect(constat({ dureeS: 3_100 })).toBe('plus-vite-meme-effort');
    expect(constat({ dureeS: 3_100, fcMoyenne: 158 })).toBe('plus-vite-plus-dur');
    expect(constat({ dureeS: 3_100, rpe: 7 })).toBe('plus-vite-plus-dur');
    expect(constat({ dureeS: 3_100, fcMoyenne: 140, rpe: 4 })).toBe('plus-vite-moins-dur');
    expect(constat({ fcMoyenne: 140 })).toBe('meme-allure-moins-dur');
    expect(constat({ rpe: 6 })).toBe('meme-allure-plus-dur');
    expect(constat({ dureeS: 3_500 })).toBe('plus-lent-meme-effort');
    expect(constat({ dureeS: 3_500, rpe: 2 })).toBe('plus-lent-moins-dur');
    expect(constat({ dureeS: 3_500, rpe: 6 })).toBe('plus-lent-plus-dur');
  });

  it('ne tranche pas quand le cœur et le ressenti se contredisent', () => {
    expect(constat({ dureeS: 3_100, fcMoyenne: 158, rpe: 2 })).toBe('effort-contradictoire');
  });

  it('dit qu’il manque l’effort quand aucune des deux mesures n’existe des deux côtés', () => {
    expect(constat({ dureeS: 3_100, fcMoyenne: null, rpe: null })).toBe('effort-inconnu');
    expect(constat({ dureeS: 3_100, fcMoyenne: null }, { rpe: null })).toBe('effort-inconnu');
  });

  it('donne les mètres par battement et la seconde moitié de chaque sortie', () => {
    const passages = { v: 1 as const, secondes: [320, 320, 330, 330, 330, 330, 330, 330, 340, 340] };
    const { ecarts } = comparerSorties(sortie({ passages }), plusTard({ dureeS: 3_000 }));
    expect(ecarts.metresParBattement).toEqual([1.23, 1.35]);
    expect(ecarts.secondeMoitiePct).toEqual([2.5, null]);
    expect(ecarts.fc).toBe(0);
    // Trois kilomètres ne disent rien d'une seconde moitié.
    const court = { v: 1 as const, secondes: [320, 330, 340] };
    expect(comparerSorties(sortie({ passages: court }), plusTard({})).ecarts.secondeMoitiePct).toEqual([null, null]);
    expect(comparerSorties(sortie({ fcMoyenne: null }), plusTard({})).ecarts).toMatchObject({
      fc: null,
      metresParBattement: [null, 1.23],
    });
  });
});

describe('sorties à proposer pour une comparaison', () => {
  it('garde celles qui se comparent, les plus récentes d’abord, sans la sortie elle-même ni son double', () => {
    const journal = [
      sortie({ id: 'vieille', date: '2026-01-10' }),
      sortie({}),
      sortie({ id: 'double', doublonDe: 'b' }),
      sortie({ id: 'sentier', terrain: 'sentier' }),
      plusTard({}),
      sortie({ id: 'sans-terrain', date: '2026-11-01', terrain: null }),
    ];
    expect(sortiesComparables(plusTard({}), journal).map(({ sortie: { id }, niveau }) => [id, niveau])).toEqual([
      ['sans-terrain', 'avec-reserve'],
      ['a', 'comparables'],
      ['vieille', 'comparables'],
    ]);
    expect(sortiesComparables(plusTard({}), journal, 1)).toHaveLength(1);
  });
});
