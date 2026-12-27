import { describe, expect, it } from 'vitest';
import { indicateurs, validerSortie } from '@/lib/domain/sorties';
import { semainesDe } from '@/lib/domain/fenetres';
import { lireRecap } from '@/lib/serveur/recap';
import { sortieCommunautaire } from '@/lib/serveur/communaute';
import { creerSortie, definirPartage, journalDe } from '@/lib/serveur/journal';
import { insererUsagers, usagerDeTest, type FabriqueStockage } from './stockages';

export function suiteAllureArrondi(fabrique: FabriqueStockage) {
  describe('ALLURE-ARRONDI-01', () => {
    it('demi-seconde exacte et arrondi à la seconde supérieure', () => {
      expect(indicateurs(4400, 891)).toMatchObject({ allureSKm: 202.5, allure: '3:23 /km' });
      expect(indicateurs(4400, 890).allure).toBe('3:22 /km');
      expect(indicateurs(4400, 892).allure).toBe('3:23 /km');
      expect(indicateurs(10000, 3000)).toMatchObject({ allureSKm: 300, allure: '5:00 /km', vitesseKmh: 12 });
    });
    it('préserve limites du journal, zéros, négatifs et affichage non fini', () => {
      for (const [m, s] of [
        [0, 891],
        [-1, 891],
        [4400, 0],
        [4400, -1],
      ] as const) {
        expect(indicateurs(m, s)).toEqual({ allureSKm: null, allure: '—', vitesseKmh: null });
      }
      for (const [m, s] of [
        [NaN, 891],
        [Infinity, 891],
        [4400, NaN],
        [4400, Infinity],
      ] as const) {
        expect(indicateurs(m, s).allure).toBe('—');
      }
      // Hors journal : ne pas introduire de débordement intermédiaire pour une durée finie.
      expect(indicateurs(1000, Number.MAX_VALUE).allureSKm).toBe(Number.MAX_VALUE);
      expect(indicateurs(300000, 259200).allureSKm).toBe(864);
    });
    it('journal, communauté et récap réels : arrondi seul, charge et totaux inchangés', async () => {
      const base = await fabrique();
      try {
        const stockage = base.stockage;
        const options = { stockage, maintenant: new Date('2026-12-12T15:00:00Z') };
        await insererUsagers(stockage, usagerDeTest('allure-a'), usagerDeTest('allure-b'));
        const valide = validerSortie(
          {
            date: '2026-12-10',
            type: 'facile',
            titre: 'Allure fictive',
            distance: '4,4',
            duree: '14:51',
            denivele: '',
            notes: '',
            rpe: '5',
          },
          '2026-12-12',
        );
        if (!valide.ok) throw new Error('Fixture invalide');
        const id = await creerSortie('allure-a', valide.valeur, 'saisie', options);
        const journal = await journalDe('allure-a', options);
        expect(journal[0]).toMatchObject({ distanceM: 4400, dureeS: 891, rpe: 5, charge: 74 });
        expect(semainesDe(journal, '2026-12-12', 1)[0]).toMatchObject({
          distanceM: 4400,
          dureeCourseS: 891,
          seances: 1,
        });
        const recap = await lireRecap('allure-a', '2026-12', options);
        expect(recap?.recap.totaux).toMatchObject({ metres: 4400, dureeS: 891, sorties: 1 });
        expect(recap?.partageable.totaux).toMatchObject({ metres: 4400, dureeS: 891, sorties: 1 });
        expect(await journalDe('allure-b', options)).toEqual([]);
        expect(await sortieCommunautaire({ usagerId: 'allure-b', estAdmin: false }, id, options)).toBeNull();
        await definirPartage('allure-a', id, 'membres', true, options);
        expect.soft(journal[0]?.allure).toBe('3:23 /km');
        expect
          .soft((await sortieCommunautaire({ usagerId: 'allure-b', estAdmin: false }, id, options))?.allure)
          .toBe('3:23 /km');
      } finally {
        await base.fermer();
      }
    });
  });
}
