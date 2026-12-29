import { describe, expect, it } from 'vitest';
import {
  decisionDe,
  ecartPct,
  niveauDeRisque,
  propositionDuJournal,
  validerPerformance,
  type PerformanceDatee,
  type SortieDeProposition,
} from '@/lib/domain/references-allure';

const AUJOURDHUI = '2026-12-25';
const perf = (
  distanceM: number,
  dureeS: number,
  realiseeLe = '2026-11-01',
  sortieId: string | null = null,
): PerformanceDatee => ({
  distanceM,
  dureeS,
  realiseeLe,
  sortieId,
});
const course = (
  id: string,
  distanceM: number,
  dureeS: number,
  reste: Partial<SortieDeProposition> = {},
): SortieDeProposition => ({
  id,
  date: '2026-12-01',
  type: 'course',
  sport: 'course',
  terrain: 'route',
  distanceM,
  dureeS,
  deniveleM: 0,
  rpe: null,
  doublonDe: null,
  ...reste,
});

describe('écart entre deux performances', () => {
  it('se lit à distance égale : négatif, la seconde est plus rapide', () => {
    expect(ecartPct(perf(10_000, 3000), perf(10_000, 2910))).toBe(-3);
    expect(ecartPct(perf(10_000, 3000), perf(10_000, 3060))).toBe(2);
    // 5 km en 24:00 et 10 km en 50:02 : la même performance, à la formule de Riegel près.
    expect(ecartPct(perf(5_000, 1440), perf(10_000, 3002))).toBe(0);
  });
});

describe('niveau de risque d’un changement d’allures', () => {
  it('une première référence, une allure plus lente ou jusqu’à 3 % plus rapide : faible', () => {
    expect(niveauDeRisque(null)).toBe('faible');
    expect(niveauDeRisque(12)).toBe('faible');
    expect(niveauDeRisque(-3)).toBe('faible');
  });

  it('au-delà de 3 % plus rapide : modéré ; au-delà de 6 % : élevé', () => {
    expect(niveauDeRisque(-3.1)).toBe('modere');
    expect(niveauDeRisque(-6)).toBe('modere');
    expect(niveauDeRisque(-6.1)).toBe('eleve');
  });
});

describe('qui décide', () => {
  const seul = { coach: false, alerte: false };

  it('la personne, quand le risque est faible', () => {
    expect(decisionDe(-2, seul)).toBe('athlete');
    expect(decisionDe(-2, { coach: true, alerte: false })).toBe('athlete');
    expect(decisionDe(null, { coach: true, alerte: false })).toBe('athlete');
  });

  it('son coach au-delà ; sans coach, la personne confirme la distance et le temps', () => {
    expect(decisionDe(-4, { coach: true, alerte: false })).toBe('coach');
    expect(decisionDe(-9, { coach: true, alerte: false })).toBe('coach');
    expect(decisionDe(-4, seul)).toBe('athlete-confirme');
    expect(decisionDe(-9, seul)).toBe('athlete-confirme');
  });

  it('personne, tant qu’une alerte attend : des allures plus rapides patientent, des allures plus lentes non', () => {
    expect(decisionDe(-1, { coach: true, alerte: true })).toBe('attendre');
    expect(decisionDe(-9, { coach: false, alerte: true })).toBe('attendre');
    expect(decisionDe(0, { coach: false, alerte: true })).toBe('athlete');
    expect(decisionDe(4, { coach: true, alerte: true })).toBe('athlete');
    expect(decisionDe(null, { coach: true, alerte: true })).toBe('athlete');
  });
});

describe('proposition tirée du journal', () => {
  const proposer = (
    enVigueur: PerformanceDatee | null,
    sorties: SortieDeProposition[],
    refusees: PerformanceDatee[] = [],
  ) => propositionDuJournal(enVigueur, sorties, refusees, AUJOURDHUI);

  it('rien sans un vrai effort : une sortie facile ne change aucune allure', () => {
    expect(proposer(null, [course('facile', 10_000, 3600, { type: 'facile' })])).toBeNull();
    expect(proposer(null, [])).toBeNull();
  });

  it('la première performance du journal, faute de référence', () => {
    expect(proposer(null, [course('a', 10_000, 3000)])).toEqual({
      motif: 'premiere',
      performance: perf(10_000, 3000, '2026-12-01', 'a'),
      ecart: null,
    });
  });

  it('une performance nettement meilleure ; sous 1 %, rien', () => {
    const avant = perf(10_000, 3000, '2026-11-01', 'a');
    const journal = [course('a', 10_000, 3000, { date: '2026-11-01' })];
    expect(proposer(avant, [...journal, course('b', 10_000, 2880)])).toMatchObject({ motif: 'plus-rapide', ecart: -4 });
    expect(proposer(avant, [...journal, course('b', 10_000, 2980)])).toBeNull();
    expect(proposer(avant, journal)).toBeNull();
  });

  it('une performance plus lente n’est proposée que si la référence a plus de six mois', () => {
    const recente = perf(10_000, 3000, '2026-11-01', 'a');
    const ancienne = perf(10_000, 3000, '2026-05-01', 'a');
    const lente = [course('b', 10_000, 3180)];
    expect(proposer(recente, lente)).toBeNull();
    expect(proposer(ancienne, lente)).toMatchObject({ motif: 'plus-recente', ecart: 6 });
  });

  it('la même sortie, corrigée depuis', () => {
    const avant = perf(10_000, 3000, '2026-12-01', 'a');
    expect(proposer(avant, [course('a', 10_500, 3000)])).toMatchObject({
      motif: 'corrigee',
      performance: perf(10_500, 3000, '2026-12-01', 'a'),
    });
  });

  it('une performance déjà refusée ne revient pas', () => {
    const journal = [course('b', 10_000, 2880), course('c', 10_000, 2950)];
    const avant = perf(10_000, 3000, '2026-11-01', 'a');
    expect(proposer(avant, journal, [perf(10_000, 2880, '2026-12-01', 'b')])).toMatchObject({
      performance: perf(10_000, 2950, '2026-12-01', 'c'),
    });
  });
});

describe('performance écrite à la main', () => {
  const lire = (distanceKm: string, duree: string, date = '2026-10-04') =>
    validerPerformance({ distanceKm, duree, date }, AUJOURDHUI, 'fr');

  it('se lit en kilomètres et en temps', () => {
    const resultat = lire('21,1', '1:45:00');
    expect(resultat.ok && resultat.valeur).toEqual({ distanceM: 21_100, dureeS: 6300, realiseeLe: '2026-10-04' });
  });

  it('refuse une distance trop courte ou trop longue, un temps illisible, une date à venir et une allure impossible', () => {
    const champs = (...args: Parameters<typeof lire>) => {
      const resultat = lire(...args);
      return resultat.ok ? [] : resultat.erreurs.map(({ champ }) => champ);
    };
    expect(champs('2', '10:00')).toEqual(['distanceKm']);
    expect(champs('60', '6:00:00')).toEqual(['distanceKm']);
    expect(champs('10', '4530')).toEqual(['duree']);
    expect(champs('10', '45:30', '2026-12-26')).toEqual(['date']);
    expect(champs('10', '20:00')).toEqual(['duree']);
  });
});
