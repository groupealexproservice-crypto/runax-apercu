/**
 * Comparateur du laboratoire sur les deux stockages : à une seule personne, sans Strava ni fréquence cardiaque, et vidé
 * avec les sorties dont il parle.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { supprimerSortie } from '@/lib/serveur/journal';
import { garderComparaison, lireComparateur, noterConditions, retirerComparaison } from '@/lib/serveur/lab-comparer';
import { COMPARAISONS_MAX } from '@/lib/performance-lab/comparateur-bornes';
import type { Stockage } from '@/lib/serveur/depots';
import { sortie } from './lab-rapports-serveur';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const [A, B] = ['comparer-a', 'comparer-b'];
const FC = 163;

export function suiteComparateurLab(fabrique: FabriqueStockage): void {
  describe('comparateur du laboratoire', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    const le = (jour: number) => ({ stockage, maintenant: new Date(Date.UTC(2026, 11, jour, 15)) });
    const garder = (usagerId: string, une: string, autre: string, note = '', jour = 21) =>
      garderComparaison(usagerId, { sorties: [une, autre], note }, le(jour));
    const lignes = () =>
      stockage.lire(async (d) => ({
        conditions: (await d.labConditions.liste()).map(({ sortieId }) => sortieId).sort(),
        paires: (await d.labComparaisons.liste()).map((c) => `${c.sortieAId} ${c.sortieBId}`).sort(),
      }));
    const refuse = (geste: Promise<unknown>) => expect(geste).rejects.toMatchObject({ name: 'ErreurMetier' });

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(stockage, usagerDeTest(A), usagerDeTest(B));
      await stockage.transaction(async (d) => {
        await d.sorties.inserer(sortie('s-ancienne', A, { date: '2026-12-01', fcMoyenne: FC, fcMax: FC + 1 }));
        await d.sorties.inserer(sortie('s-recente', A, { origine: 'fichier' }));
        await d.sorties.inserer(sortie('s-strava', A, { origine: 'strava' }));
        await d.sorties.inserer(sortie('s-autrui', B, {}));
      });
    });
    afterEach(() => base.fermer());

    it('ne lit que les siennes, sans Strava, sans fréquence cardiaque ni notes du journal', async () => {
      await garder(B, 's-autrui', 's-autrui').catch(() => null);
      const lu = await lireComparateur(A, le(21));
      // La copie de Strava ne fait pas passer la sortie autorisée pour un doublon.
      expect(lu.sorties.map(({ id, doublonDe }) => [id, doublonDe])).toEqual([
        ['s-recente', null],
        ['s-ancienne', null],
      ]);
      expect(JSON.stringify(lu)).not.toMatch(new RegExp(`${FC}|${FC + 1}|fcMoyenne|journal notes|journal ressenti`));
      expect((await lireComparateur(B, le(21))).sorties.map(({ id }) => id)).toEqual(['s-autrui']);
    });

    it('note les conditions d’une sortie à soi, et rien n’en reste quand les deux champs sont vides', async () => {
      await noterConditions(A, 's-recente', { temperatureC: 0, vent: 'fort' }, le(21));
      const conditions = async () =>
        (await lireComparateur(A, le(21))).sorties.map(({ temperatureC, vent }) => [temperatureC, vent]);
      expect(await conditions()).toEqual([
        [0, 'fort'],
        [null, null],
      ]);
      await noterConditions(A, 's-recente', { temperatureC: -5, vent: null }, le(22));
      expect((await conditions())[0]).toEqual([-5, null]);
      for (const id of ['s-autrui', 's-strava', 'inconnue']) {
        await refuse(noterConditions(A, id, { temperatureC: 12, vent: null }, le(22)));
      }
      expect((await lignes()).conditions).toEqual(['s-recente']);
      await noterConditions(A, 's-recente', { temperatureC: null, vent: null }, le(23));
      expect((await lignes()).conditions).toEqual([]);
    });

    it('garde une paire une seule fois, quel que soit l’ordre, même en deux envois simultanés', async () => {
      await Promise.all([garder(A, 's-recente', 's-ancienne', 'une'), garder(A, 's-ancienne', 's-recente', 'une')]);
      const [gardee, ...autres] = (await lireComparateur(A, le(21))).gardees;
      expect(autres).toEqual([]);
      expect(gardee).toMatchObject({ sortieAId: 's-ancienne', sortieBId: 's-recente', note: 'une' });
      await garder(A, 's-recente', 's-ancienne', 'autre note', 23);
      expect((await lireComparateur(A, le(23))).gardees).toEqual([{ ...gardee, note: 'autre note' }]);
    });

    it('refuse la même sortie, celle d’autrui, celle de Strava et une inconnue', async () => {
      for (const autre of ['s-recente', 's-autrui', 's-strava', 'inconnue']) {
        await refuse(garder(A, 's-recente', autre));
        await refuse(garder(A, autre, 's-recente'));
      }
      expect((await lignes()).paires).toEqual([]);
    });

    it('seule la personne retire une comparaison, et une seule fois', async () => {
      await garder(A, 's-recente', 's-ancienne', 'une note');
      const { id } = (await lireComparateur(A, le(21))).gardees[0]!;
      expect((await lireComparateur(B, le(21))).gardees).toEqual([]);
      await refuse(retirerComparaison(B, id, le(21)));
      expect((await lignes()).paires).toEqual(['s-ancienne s-recente']);
      await retirerComparaison(A, id, le(21));
      await refuse(retirerComparaison(A, id, le(21)));
    });

    it('s’arrête à la limite, mais laisse changer la note d’une comparaison déjà gardée', async () => {
      const ids = Array.from({ length: 21 }, (_, rang) => `n-${String(rang).padStart(2, '0')}`);
      const paires = ids.flatMap((une, rang) => ids.slice(rang + 1).map((autre) => [une, autre] as const));
      await stockage.transaction(async (d) => {
        for (const id of ids) await d.sorties.inserer(sortie(id, A, {}));
        for (const [rang, [sortieAId, sortieBId]] of paires.slice(0, COMPARAISONS_MAX).entries()) {
          const creeLe = le(21).maintenant.toISOString();
          await d.labComparaisons.inserer({ id: `c-${rang}`, usagerId: A, sortieAId, sortieBId, note: '', creeLe });
        }
      });
      await refuse(garder(A, 's-recente', 's-ancienne'));
      await garder(A, ...paires[0]!, 'changée');
      expect((await lireComparateur(A, le(21))).gardees.find(({ id }) => id === 'c-0')?.note).toBe('changée');
    });

    it('supprimer une sortie emporte ses conditions et ses comparaisons, et rien d’autre', async () => {
      await stockage.transaction((d) => d.sorties.inserer(sortie('s-tierce', A, { date: '2026-12-08' })));
      for (const id of ['s-ancienne', 's-recente']) {
        await noterConditions(A, id, { temperatureC: 8, vent: 'nul' }, le(21));
      }
      await garder(A, 's-ancienne', 's-recente');
      await garder(A, 's-tierce', 's-ancienne');
      await garder(A, 's-tierce', 's-recente');
      await supprimerSortie(A, 's-ancienne', le(22));
      expect(await lignes()).toEqual({ conditions: ['s-recente'], paires: ['s-recente s-tierce'] });
    });
  });
}
