/**
 * Seuils lus sur un rapport de laboratoire : seuls les deux types qui servent se saisissent, avec leurs bornes ; la
 * personne corrige, supprime pour de bon, et voit aussi les mesures d'un autre type déjà gardées. Données fictives.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { exporterDonnees, supprimerCompte } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import { lireIntelligenceDe } from '@/lib/serveur/intelligence';
import { ajouterSeuilsLab, corrigerSeuilsLab, mesuresLabDe, supprimerMesureLab } from '@/lib/serveur/mesures-lab';
import type { LabMesureStockee } from '@/lib/serveur/modele-decrit';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const [A, B] = ['mesures-a', 'mesures-b'] as const;
const TEST = { date: '2026-12-10', seuil1KmH: 12.5, seuil2KmH: 15 };

export function suiteMesuresLab(fabrique: FabriqueStockage): void {
  describe('mesures du laboratoire', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    const le = (instant = '2026-12-26T15:00:00.000Z') => ({ stockage, maintenant: new Date(instant) });
    const lignes = (usagerId: string) => stockage.lire((d) => d.labMesures.liste({ usagerId }));
    const garder = (ligne: Partial<LabMesureStockee> & { id: string }) =>
      stockage.transaction((d) =>
        d.labMesures.inserer({
          usagerId: A,
          type: 'allure',
          valeur: 300,
          unite: 's/km',
          provenance: 'declaree',
          mesureLe: '2026-11-02T12:00:00.000Z',
          corrigeeLe: null,
          supprimeeLe: null,
          ...ligne,
        }),
      );
    const premier = async () => {
      const [seuils] = (await mesuresLabDe(A, le())).seuils;
      if (!seuils) throw new Error('Aucun seuil gardé.');
      return seuils;
    };

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(stockage, usagerDeTest(A), usagerDeTest(B));
    });
    afterEach(() => base.fermer());

    it('garde les deux vitesses d’un même test, avec unité et provenance, pour la seule personne', async () => {
      await ajouterSeuilsLab(A, TEST, le());
      expect((await mesuresLabDe(A, le())).seuils).toEqual([{ id: expect.any(String), ...TEST, corrigeLe: null }]);
      expect(await mesuresLabDe(B, le())).toEqual({ seuils: [], autres: [] });
      expect((await lignes(A)).map(({ type, valeur, unite, provenance }) => [type, valeur, unite, provenance])).toEqual(
        expect.arrayContaining([
          ['vitesse-seuil-1', 12.5, 'km/h', 'mesuree'],
          ['vitesse-seuil-2', 15, 'km/h', 'mesuree'],
        ]),
      );
    });

    it.each([
      ['date illisible', { date: '2026-02-30' }, /date/i],
      ['date trop ancienne', { date: '1949-12-31' }, /date/i],
      ['date de demain', { date: '2026-12-27' }, /futur/i],
      ['premier seuil sous 5 km/h', { seuil1KmH: 4.99 }, /5 et 24/],
      ['second seuil au-dessus de 24 km/h', { seuil2KmH: 24.01 }, /5 et 24/],
      ['vitesse illisible', { seuil1KmH: Number.NaN }, /5 et 24/],
      ['seuils égaux', { seuil1KmH: 15 }, /plus rapide/],
      ['seuils inversés', { seuil1KmH: 16 }, /plus rapide/],
    ])('refuse à l’écriture : %s', async (_cas, champs, message) => {
      await expect(ajouterSeuilsLab(A, { ...TEST, ...champs }, le())).rejects.toThrow(message);
      await ajouterSeuilsLab(A, TEST, le());
      const { id } = await premier();
      await expect(corrigerSeuilsLab(A, id, { ...TEST, ...champs }, le())).rejects.toThrow(message);
      expect(await premier()).toEqual({ id, ...TEST, corrigeLe: null });
    });

    it('accepte les bornes et la date du jour à Montréal, même quand il est déjà demain ailleurs', async () => {
      // 2 h 30 UTC le 27 : encore le 26 à Montréal.
      const soir = le('2026-12-27T02:30:00.000Z');
      await ajouterSeuilsLab(A, { date: '2026-12-26', seuil1KmH: 5, seuil2KmH: 24 }, soir);
      await expect(ajouterSeuilsLab(A, { ...TEST, date: '2026-12-27' }, soir)).rejects.toThrow(/futur/i);
      // Au petit matin, la mesure du jour précède midi : elle se garde quand même, puis se corrige.
      const matin = le('2026-12-26T06:00:00.000Z');
      await expect(mesuresLabDe(A, matin)).resolves.toMatchObject({ seuils: [{ date: '2026-12-26' }] });
      await corrigerSeuilsLab(A, (await premier()).id, { date: '2026-12-26', seuil1KmH: 6, seuil2KmH: 23 }, matin);
      expect(await premier()).toMatchObject({ seuil1KmH: 6, seuil2KmH: 23, corrigeLe: expect.any(String) });
    });

    it('une seule paire par date, la plus récente d’abord', async () => {
      await ajouterSeuilsLab(A, TEST, le());
      await expect(ajouterSeuilsLab(A, { ...TEST, seuil2KmH: 16 }, le())).rejects.toThrow(/déjà/);
      await ajouterSeuilsLab(A, { ...TEST, date: '2026-06-01' }, le());
      await ajouterSeuilsLab(A, { ...TEST, date: '2026-12-20' }, le());
      expect((await mesuresLabDe(A, le())).seuils.map((s) => s.date)).toEqual([
        '2026-12-20',
        '2026-12-10',
        '2026-06-01',
      ]);
      // La même date reste libre pour une autre personne.
      await ajouterSeuilsLab(B, TEST, le());
    });

    it('deux envois simultanés de la même date ne gardent qu’une paire', async () => {
      const envois = await Promise.allSettled([ajouterSeuilsLab(A, TEST, le()), ajouterSeuilsLab(A, TEST, le())]);
      expect(envois.map((envoi) => envoi.status).sort()).toEqual(['fulfilled', 'rejected']);
      expect(await lignes(A)).toHaveLength(2);
    });

    it('corrige les valeurs et la date, garde l’instant, refuse la date d’une autre paire et l’identifiant d’autrui', async () => {
      await ajouterSeuilsLab(A, TEST, le());
      await ajouterSeuilsLab(A, { ...TEST, date: '2026-06-01' }, le());
      const { id } = await premier();
      const corrige = { date: '2026-12-11', seuil1KmH: 12.75, seuil2KmH: 15.25 };
      await corrigerSeuilsLab(A, id, corrige, le());
      expect(await premier()).toEqual({ id, ...corrige, corrigeLe: '2026-12-26T15:00:00.000Z' });
      await expect(corrigerSeuilsLab(A, id, { ...corrige, date: '2026-06-01' }, le())).rejects.toThrow(/déjà/);

      for (const [qui, quoi] of [
        [B, id],
        [A, 'inconnu'],
      ] as const) {
        await expect(corrigerSeuilsLab(qui, quoi, TEST, le())).rejects.toThrow(/introuvable/);
        await expect(supprimerMesureLab(qui, quoi, le())).rejects.toThrow(/introuvable/);
      }
      expect(await premier()).toEqual({ id, ...corrige, corrigeLe: '2026-12-26T15:00:00.000Z' });
    });

    it('supprime pour de bon les deux lignes de la paire, et rien d’autre', async () => {
      await ajouterSeuilsLab(A, TEST, le());
      await ajouterSeuilsLab(A, { ...TEST, date: '2026-06-01' }, le());
      await ajouterSeuilsLab(B, TEST, le());
      await supprimerMesureLab(A, (await premier()).id, le());
      expect((await mesuresLabDe(A, le())).seuils.map((s) => s.date)).toEqual(['2026-06-01']);
      expect(await lignes(A)).toHaveLength(2);
      expect(await lignes(B)).toHaveLength(2);
    });

    it('une mesure d’un autre type, ou un seuil seul, se voit et se supprime, mais ne se corrige pas', async () => {
      await garder({ id: 'allure-gardee' });
      await garder({ id: 'seuil-seul', type: 'vitesse-seuil-1', valeur: 12, unite: 'km/h', provenance: 'mesuree' });
      await garder({ id: 'deja-retiree', supprimeeLe: '2026-11-03T12:00:00.000Z' });
      const { seuils, autres } = await mesuresLabDe(A, le());
      expect(seuils).toEqual([]);
      expect(
        autres
          .map(({ id, type, valeur, unite, provenance, date }) => [id, type, valeur, unite, provenance, date])
          .sort(),
      ).toEqual([
        ['allure-gardee', 'allure', 300, 's/km', 'declaree', '2026-11-02'],
        ['seuil-seul', 'vitesse-seuil-1', 12, 'km/h', 'mesuree', '2026-11-02'],
      ]);
      await expect(corrigerSeuilsLab(A, 'allure-gardee', TEST, le())).rejects.toThrow(/introuvable/);
      await expect(corrigerSeuilsLab(A, 'seuil-seul', TEST, le())).rejects.toThrow(/introuvable/);
      await expect(supprimerMesureLab(A, 'deja-retiree', le())).rejects.toThrow(/introuvable/);
      await supprimerMesureLab(A, 'allure-gardee', le());
      await supprimerMesureLab(A, 'seuil-seul', le());
      expect((await lignes(A)).map((ligne) => ligne.id)).toEqual(['deja-retiree']);
    });

    it('entre dans l’export de la personne, disparaît avec son compte, et aucun moteur ne la lit', async () => {
      const avant = await lireIntelligenceDe(A, le());
      await ajouterSeuilsLab(A, TEST, le());
      await ajouterSeuilsLab(B, TEST, le());
      expect(await lireIntelligenceDe(A, le())).toEqual(avant);
      expect(JSON.stringify(await exporterDonnees(A, le()))).toContain('vitesse-seuil-2');
      await supprimerCompte(A, le());
      expect(await lignes(A)).toEqual([]);
      expect(await lignes(B)).toHaveLength(2);
    });
  });
}
