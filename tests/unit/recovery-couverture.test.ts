import { describe, expect, it } from 'vitest';
import { indiceRecuperation, type BilanIndex } from '@/lib/intelligence/recovery-index';

const JOUR = '2026-12-26';
const dernier: BilanIndex = { date: JOUR, fatigue: 3, sommeilMin: 450, qualiteSommeil: 3 };
const historique = (jour: number, champs: Partial<Omit<BilanIndex, 'date'>> = {}): BilanIndex => ({
  date: `2026-12-${jour}`,
  fatigue: null,
  sommeilMin: null,
  qualiteSommeil: null,
  ...champs,
});
const lire = (bilans: BilanIndex[], chargeRecente: number | null = 100) =>
  indiceRecuperation({
    accord: true,
    bilans: [...bilans, dernier],
    aujourdhui: JOUR,
    chargeRecente,
    chargePrecedente: 100,
  });

describe('couverture des mesures de référence du Recovery Index', () => {
  it('cinq bilans historiques sans mesure ne changent ni la valeur ni la confiance ni la référence', () => {
    const sansHistorique = lire([]);
    expect(sansHistorique).toMatchObject({ valeur: 68, confiance: 'insuffisante', reference: 'aucune' });
    expect(lire([20, 21, 22, 23, 24].map((jour) => historique(jour)))).toEqual(sansHistorique);
  });

  it('des mesures invalides ou de qualité seule ne créent pas de référence de fatigue/sommeil', () => {
    expect(
      lire([
        historique(20, { fatigue: 0, sommeilMin: 0, qualiteSommeil: 5 }),
        historique(21, { fatigue: 6, sommeilMin: 1441, qualiteSommeil: 1 }),
        historique(22, { fatigue: Number.NaN, sommeilMin: Number.POSITIVE_INFINITY }),
      ]),
    ).toEqual(lire([]));
  });

  it('une seule référence disponible demeure personnelle mais ne suffit pas pour la confiance composite', () => {
    const fatigueSeule = [20, 21, 22, 23, 24].map((jour) => historique(jour, { fatigue: 3 }));
    expect(lire(fatigueSeule)).toMatchObject({ valeur: 68, confiance: 'insuffisante', reference: 'personnelle' });
  });

  it('la couverture suit chaque série de mesures, même si les jours ne se recouvrent pas', () => {
    expect(
      lire([
        historique(20, { fatigue: 3 }),
        historique(21, { fatigue: 3 }),
        historique(22, { sommeilMin: 450 }),
        historique(23, { sommeilMin: 450 }),
      ]),
    ).toMatchObject({ valeur: 68, confiance: 'moyenne', reference: 'personnelle' });
  });

  it('deux mesures valides de chaque référence donnent une confiance moyenne, cinq une confiance élevée', () => {
    const complets = [20, 21, 22, 23, 24].map((jour) =>
      historique(jour, { fatigue: 3, sommeilMin: 450, qualiteSommeil: 3 }),
    );
    expect(lire(complets.slice(0, 2))).toMatchObject({ valeur: 68, confiance: 'moyenne', reference: 'personnelle' });
    expect(lire(complets)).toMatchObject({ valeur: 68, confiance: 'elevee', reference: 'personnelle' });
    expect(lire(complets, null)).toMatchObject({ valeur: 68, confiance: 'moyenne', reference: 'personnelle' });
    expect(lire([...complets.slice(0, 2), ...[23, 24, 25].map((jour) => historique(jour))])).toEqual(
      lire(complets.slice(0, 2)),
    );
  });
});
