/** Données à vérifier avant d'en tirer une conclusion : ce qui se contredit, ce qui manque. */
import { describe, expect, it } from 'vitest';
import { allureImpossible, examinerJournal, type SortieExaminee } from '@/lib/domain/qualite-donnees';

const AUJOURDHUI = '2026-12-25';
const sortie = (partiel: Partial<SortieExaminee>): SortieExaminee => ({
  id: 's1',
  date: '2026-12-20',
  type: 'facile',
  sport: 'course',
  terrain: 'route',
  distanceM: 10_000,
  dureeS: 3_300,
  deniveleM: 40,
  fcMoyenne: null,
  fcMax: null,
  rpe: 4,
  passages: null,
  doublonDe: null,
  ...partiel,
});
const codes = (sorties: SortieExaminee[], fcMax: number | null = null) =>
  examinerJournal(sorties, fcMax, AUJOURDHUI).aVerifier.map((signalement) => signalement.code);

describe('sorties à vérifier', () => {
  it('ne dit rien d’une sortie ordinaire', () => {
    expect(codes([sortie({})])).toEqual([]);
  });

  it('signale une allure impossible, selon la distance', () => {
    expect(allureImpossible(1_000, 129)).toBe(true);
    expect(allureImpossible(1_000, 135)).toBe(false);
    expect(allureImpossible(5_000, 5 * 145)).toBe(true);
    expect(allureImpossible(5_000, 5 * 155)).toBe(false);
    expect(allureImpossible(21_100, 21.1 * 155)).toBe(true);
    expect(allureImpossible(400, 40)).toBe(false);
    expect(codes([sortie({ dureeS: 1_300 })])).toEqual(['allure-impossible']);
  });

  it('signale une course à l’allure d’une marche, sauf en sentier ou en forte montée', () => {
    expect(codes([sortie({ dureeS: 7_300 })])).toEqual(['allure-de-marche']);
    expect(codes([sortie({ dureeS: 7_300, terrain: 'sentier' })])).toEqual([]);
    expect(codes([sortie({ dureeS: 7_300, deniveleM: 600 })])).toEqual([]);
    expect(codes([sortie({ dureeS: 7_300, sport: 'marche' })])).toEqual([]);
  });

  it('signale des pauses comprises dans la durée : l’allure affichée est plus lente que la course', () => {
    const passages = { v: 1 as const, secondes: Array.from({ length: 10 }, () => 300) };
    expect(codes([sortie({ passages, dureeS: 3_300 })])).toEqual(['pauses-comprises']);
    expect(codes([sortie({ passages, dureeS: 3_100 })])).toEqual([]);
  });

  it('signale une fréquence au-dessus du maximum connu, et un dénivelé invraisemblable', () => {
    expect(codes([sortie({ fcMax: 195 })], 188)).toEqual(['fc-au-dessus-du-max']);
    expect(codes([sortie({ fcMax: 188 })], 188)).toEqual([]);
    expect(codes([sortie({ fcMax: 195 })])).toEqual([]);
    expect(codes([sortie({ deniveleM: 2_600 })])).toEqual(['denivele-invraisemblable']);
  });

  it('ne relève pas deux fois une sortie enregistrée par deux appareils', () => {
    expect(codes([sortie({ dureeS: 1_300 }), sortie({ id: 's2', dureeS: 1_300, doublonDe: 's1' })])).toEqual([
      'allure-impossible',
    ]);
  });

  it('range les plus récentes d’abord et donne ce qu’il faut pour vérifier', () => {
    const examen = examinerJournal(
      [sortie({ id: 'a', date: '2026-10-01', dureeS: 1_300 }), sortie({ id: 'b', dureeS: 1_250 })],
      null,
      AUJOURDHUI,
    );
    expect(examen.aVerifier.map((s) => s.sortieId)).toEqual(['b', 'a']);
  });
});

describe('ce qui manque pour conclure', () => {
  it('compte les sorties des 28 derniers jours sans effort, sans terrain', () => {
    const sorties = [
      sortie({ id: 'a', rpe: null }),
      sortie({ id: 'b', terrain: null }),
      sortie({ id: 'c', date: '2026-11-28' }),
      sortie({ id: 'd', date: '2026-11-27', rpe: null, terrain: null }),
    ];
    expect(examinerJournal(sorties, null, AUJOURDHUI).manques).toEqual({ sorties: 3, sansEffort: 1, sansTerrain: 1 });
  });

  it('dit qu’un journal de moins de trois sorties récentes ne montre aucune tendance', () => {
    expect(examinerJournal([sortie({})], null, AUJOURDHUI).suffisant).toBe(false);
    expect(examinerJournal([sortie({}), sortie({ id: 'b' }), sortie({ id: 'c' })], null, AUJOURDHUI).suffisant).toBe(
      true,
    );
  });
});
