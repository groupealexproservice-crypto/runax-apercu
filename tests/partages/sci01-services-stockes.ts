/** SCI-01 : deux services réels et écritures synthétiques, sans mocks des projections ni des dépôts. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { SortieValidee } from '@/lib/domain/sorties';
import type { Stockage } from '@/lib/serveur/depots';
import { lireIntelligenceDe } from '@/lib/serveur/intelligence';
import { creerSortie } from '@/lib/serveur/journal';
import { lireMoteursDe } from '@/lib/serveur/performance-lab';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const JOUR = '2026-12-26';
const COURSE: SortieValidee = {
  date: JOUR,
  type: 'facile',
  sport: 'course',
  terrain: 'route',
  titre: 'Course synthétique SCI-01',
  distanceM: 5000,
  dureeS: 1800,
  deniveleM: null,
  notes: '',
  ressenti: '',
  rpe: 8,
};

export function suiteSci01ServicesStockes(fabrique: FabriqueStockage, postgres: boolean): void {
  describe('SCI-01 — parité des signaux sur journal réellement stocké', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    const le = (jour = JOUR) => ({ stockage, maintenant: new Date(`${jour}T15:00:00.000Z`) });
    const creer = (champs: Partial<SortieValidee> = {}) =>
      creerSortie('sci01', { ...COURSE, ...champs }, 'saisie', le(champs.date ?? JOUR));
    const journalStocke = () => stockage.lire((d) => d.sorties.deAuteur('sci01'));
    const comparer = async (attendu: boolean) => {
      const avant = await journalStocke();
      const intelligence = await lireIntelligenceDe('sci01', le());
      const lab = await lireMoteursDe('sci01', le());
      expect(intelligence.signaux.some((s) => s.code === 'rpe-eleve')).toBe(attendu);
      expect(lab.signaux.some((s) => s.code === 'rpe-eleve')).toBe(attendu);
      expect(await journalStocke()).toEqual(avant);
      return intelligence;
    };

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(stockage, usagerDeTest('sci01'));
      await creer();
    });
    afterEach(() => base.fermer());

    it('un seul 8 ne déclenche rien, deux 8 valides déclenchent les deux signaux', async () => {
      expect(await comparer(false)).toMatchObject({ charge7: 240, charge7Etat: 'complete', seances7: 1 });
      await creer({ date: '2026-12-25' });
      expect(await comparer(true)).toMatchObject({ charge7: 480, charge7Etat: 'complete', seances7: 2 });
    });

    it('une note hors échelle ne devient jamais un second effort élevé', async () => {
      // Appel interne intentionnellement hors contrat SortieValidee, pas une saisie utilisateur.
      const invalide = () => creer({ date: '2026-12-25', rpe: 11 });
      if (postgres) {
        await expect(invalide()).rejects.toMatchObject({ code: '23514', constraint: 'sorties_rpe_check' });
        expect(await journalStocke()).toHaveLength(1);
        expect(await comparer(false)).toMatchObject({ charge7: 240, charge7Etat: 'complete' });
      } else {
        await invalide();
        expect(await journalStocke()).toHaveLength(2);
        expect(await comparer(false)).toMatchObject({ charge7: 240, charge7Etat: 'partielle' });
      }
    });

    it.each([0, Number.NaN])(
      'distance invalide %s : les deux services ignorent ce second effort',
      async (distanceM) => {
        // Les deux stockages reçoivent une fixture historique synthétique hors contrat. Le JSON représente NaN par null.
        await creer({ date: '2026-12-25', distanceM });
        const journal = await journalStocke();
        expect(journal).toHaveLength(2);
        const invalide = journal.find((s) => s.date === '2026-12-25');
        expect(invalide).toBeDefined();
        if (distanceM === 0) expect(invalide?.distanceM).toBe(0);
        else expect(invalide?.distanceM).toBe(postgres ? Number.NaN : null);
        expect(await comparer(false)).toMatchObject({ charge7: 240, charge7Etat: 'complete', seances7: 1 });
      },
    );
  });
}
