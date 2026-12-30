/** Échéance des entrées, en SIMULATION : ce qui pourrait expirer, sans jamais rien effacer. Données fictives. */
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import type { Stockage } from '@/lib/serveur/depots';
import { lireAncres } from '@/lib/serveur/revocations/ancres';
import {
  calculerEcheance,
  departValide,
  simulerEcheance,
  type CopieRestaurable,
  type SituationJournal,
} from '@/lib/serveur/revocations/echeance';
import { defautsDeSuite, deriverCles } from '@/lib/serveur/revocations/journal';
import { evaluerPreuve } from '@/lib/serveur/revocations/preuve';
import { creerStockageJournalise } from '@/lib/serveur/revocations/stockage';
import { creerTemoinDossier } from '@/lib/serveur/revocations/temoin';
import { exporterDonneesDe, importerDonnees } from './revocations-copie';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const [K1, K2] = [Buffer.alloc(32, 1), Buffer.alloc(32, 2)];
const ANCIENNE = deriverCles(K1);
const CLES = deriverCles(K2, [K1]);
const JOUR = 24 * 60 * 60 * 1000;
const DEBUT = Date.parse('2026-01-01T10:00:00.000Z');
const COMPTES = ['ech-a', 'ech-b', 'ech-c'] as const;

export function suiteEcheance(fabrique: FabriqueStockage): void {
  describe('échéance simulée du journal des révocations', () => {
    let base: StockageDeTest;
    let dossier: string;
    let lignes: string[];
    let jour: number;
    let copies: { jour: number; stockage: Stockage; tete: number }[];
    const ouvertes: StockageDeTest[] = [];
    const maintenant = () => new Date(DEBUT + jour * JOUR);
    const source = (cles = CLES) =>
      creerStockageJournalise(base.stockage, {
        cles,
        temoin: creerTemoinDossier(dossier, cles),
        delaiTemoinMs: 10_000,
        horloge: maintenant,
        journal: { info: (l: string) => void lignes.push(l), error: () => undefined },
      });
    const copier = async () => {
      const copie = await fabrique();
      ouvertes.push(copie);
      await importerDonnees(copie.stockage, await exporterDonneesDe(base.stockage));
      const tete = (await copie.stockage.lire((d) => d.revocations.liste())).at(-1)?.numero ?? 0;
      copies.push({ jour, stockage: copie.stockage, tete });
    };
    const situation = async (autres: Partial<SituationJournal> = {}): Promise<SituationJournal> => ({
      entrees: (await creerTemoinDossier(dossier, CLES).toutLire()).entrees,
      enAttente: 0,
      copies: copies.map((c): CopieRestaurable => ({
        nom: `j${c.jour}`,
        tete: c.tete,
        priseLe: new Date(DEBUT + c.jour * JOUR).toISOString(),
        finRestaurabilite: null,
        horsSite: false,
      })),
      inventaireAtteste: true,
      sauvegardesInterrompues: false,
      finaliteJuridiqueLevee: true,
      gel: null,
      ancre: lireAncres(lignes.join('\n')).ancres.at(-1)!,
      maintenant: maintenant(),
      ...autres,
    });
    const juger = async (copie: Stockage, simulation: ReturnType<typeof simulerEcheance>) => {
      const { ancres } = lireAncres(lignes.join('\n'));
      const lecture = { entrees: simulation.gardees, illisibles: [], confirme: simulation.gardees.at(-1)?.numero ?? 0 };
      return evaluerPreuve(copie, lecture, ancres, CLES, ancres.at(-1)!.le, simulation.depart);
    };

    beforeEach(async () => {
      base = await fabrique();
      dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-echeance-'));
      lignes = [];
      copies = [];
      jour = 0;
      await insererUsagers(base.stockage, ...COMPTES.map((id) => usagerDeTest(id)));
      for (const id of COMPTES) {
        await accorderConsentement(id, 'sante', 'fr', { stockage: base.stockage, maintenant: maintenant() });
      }
      // Jour 0 : ouverture (1), copie. Jour 5 : retrait A (2). Jour 10 : copie. Jour 20 : retrait B (3), nouvelle clé.
      await source(ANCIENNE).battre();
      await copier();
      const retirer = (id: string, cles = CLES) =>
        retirerConsentement(id, 'sante', { stockage: source(cles), maintenant: maintenant() });
      jour = 5;
      await retirer('ech-a', ANCIENNE);
      jour = 10;
      await copier();
      jour = 20;
      await retirer('ech-b');
      // Jour 50 : copie. Jour 60 : retrait C (4), battement et ancre (5).
      jour = 50;
      await copier();
      jour = 60;
      await retirer('ech-c');
      await source().battre({ force: true });
    });
    afterEach(async () => {
      await base.fermer();
      for (const copie of ouvertes.splice(0)) await copie.fermer();
      await rm(dossier, { recursive: true, force: true });
    });

    it('une vieille copie retient ce qui la suit, même après 35 jours', async () => {
      expect(calculerEcheance(CLES, await situation())).toEqual({
        jusqua: 1,
        motifs: ['entrées âgées retenues par une copie, l’ancre ou leur lot'],
      });
      copies.shift();
      expect(calculerEcheance(CLES, await situation()).jusqua).toBe(2);
      copies.shift();
      // Le retrait B a 40 jours et la seule copie restante le contient déjà. C est trop récent.
      expect(calculerEcheance(CLES, await situation())).toEqual({ jusqua: 3, motifs: [] });
      jour = 200;
      // L'ancre a 140 jours : elle ne dit rien des retraits faits depuis. Rien ne peut expirer sur cette preuve.
      expect(calculerEcheance(CLES, await situation())).toEqual({ jusqua: 0, motifs: ['intervalle non couvert'] });
      await source().battre();
      expect(calculerEcheance(CLES, await situation()).jusqua).toBe(3);
    });

    it('une copie détruite cesse de retenir après sa fin et sa marge, pas avant ; sans fin connue, jamais', async () => {
      const [premiere, ...suivantes] = (await situation()).copies;
      const avecFin = async (jours: number | null, change: Partial<CopieRestaurable> = {}) => {
        const finRestaurabilite = jours === null ? null : new Date(DEBUT + jours * JOUR).toISOString();
        return calculerEcheance(
          CLES,
          await situation({ copies: [{ ...premiere!, finRestaurabilite, ...change }, ...suivantes] }),
        );
      };
      // Au jour 60 : la copie du jour 0 retient le retrait A (2) tant que sa fin et cinq jours ne sont pas passés.
      expect((await avecFin(null)).jusqua).toBe(1);
      expect((await avecFin(55)).jusqua).toBe(1);
      expect((await avecFin(54)).jusqua).toBe(2);
      // Une fin avant la prise, une prise future, une date absente, ou une copie qui contiendrait plus jeune qu'elle.
      for (const [jours, change] of [
        [-3, {}],
        [null, { priseLe: new Date(DEBUT + 90 * JOUR).toISOString() }],
        [54, { priseLe: '' }],
        [54, { tete: 2 }],
      ] as const) {
        expect(await avecFin(jours, change)).toEqual({
          jusqua: 0,
          motifs: ['chronologie de copie incohérente : j0'],
        });
      }
    });

    it('le journal raccourci prouve la même chose à chaque copie de l’inventaire, et rien à une copie oubliée', async () => {
      const oubliee = copies.shift()!;
      const s = await situation();
      const entier = simulerEcheance(CLES, s.entrees, { jusqua: 0, motifs: [] }, maintenant());
      expect(entier).toMatchObject({ depart: null, gardees: s.entrees, clesAGarder: 1 });
      const court = simulerEcheance(CLES, s.entrees, calculerEcheance(CLES, s), maintenant());
      expect(court.gardees.map((e) => e.numero)).toEqual([3, 4, 5]);
      for (const { stockage } of copies) {
        const avant = await juger(stockage, entier);
        expect(avant.complete).toBe(true);
        expect(await juger(stockage, court)).toEqual(avant);
      }
      expect(await juger(oubliee.stockage, court)).toMatchObject({
        complete: false,
        prouveJusquA: null,
        depuisLaCopie: [],
        motifs: expect.arrayContaining(['copie plus ancienne que le point de départ du journal']),
      });
      // Les entrées de l'ancienne clé sont parties : elle ne sert plus.
      expect(court.clesAGarder).toBe(0);
      // Rien n'a été effacé, ni en base ni au témoin.
      expect(await source().controler()).toBeNull();
      expect((await situation()).entrees).toEqual(s.entrees);
      expect(await base.stockage.lire((d) => d.revocations.compter())).toBe(5);
    });

    it('au moindre doute, tout est gardé', async () => {
      const s = await situation();
      copies.splice(0, 2);
      const sain = await situation();
      expect(calculerEcheance(CLES, sain).jusqua).toBe(3);
      const doutes: Partial<SituationJournal>[] = [
        { inventaireAtteste: false },
        { copies: [] },
        { copies: [...sain.copies, { ...sain.copies[0]!, nom: 'cle-usb', tete: null }] },
        { gel: 'enquête' },
        { enAttente: 1 },
        { sauvegardesInterrompues: true },
        { finaliteJuridiqueLevee: false },
        { ancre: null },
        { ancre: { ...s.ancre!, empreinte: 'f'.repeat(64) } },
        // La bonne entrée, avec une autre date : le texte de l'ancre ne fait pas foi.
        { ancre: { ...s.ancre!, le: new Date(DEBUT + 60 * JOUR + 1).toISOString() } },
        { maintenant: new Date(DEBUT + 62 * JOUR) },
        { entrees: s.entrees.filter((e) => e.numero !== 2) },
        { maintenant: new Date(DEBUT + 30 * JOUR) },
        { maintenant: new Date(Number.NaN) },
        { dureeJours: 1 },
        { dureeJours: Number.NaN },
        { margeJours: 0 },
        { margeJours: Number.NaN },
      ];
      for (const doute of doutes) {
        const { jusqua, motifs } = calculerEcheance(CLES, { ...sain, ...doute });
        expect({ jusqua, dit: motifs.length > 0 }, JSON.stringify(doute)).toEqual({ jusqua: 0, dit: true });
      }
    });

    it('fin du témoin effacée avec ses confirmations : l’ancre à jour le voit, l’ancre périmée ferme aussi', async () => {
      const { ancres } = lireAncres(lignes.join('\n'));
      const [perimee, aJour] = [ancres[0]!, ancres.at(-1)!];
      expect([perimee.numero, aJour.numero]).toEqual([1, 5]);
      const { stockage, tete } = copies.at(-1)!;
      // Le retrait C (4) et le battement (5) ont disparu : le témoin s'arrête où s'arrête la copie.
      const { entrees } = await situation();
      const tronque = { entrees: entrees.slice(0, tete), illisibles: [], confirme: tete };
      const juge = (ancre: typeof aJour) => evaluerPreuve(stockage, tronque, [ancre], CLES, aJour.le);
      expect(await juge(aJour)).toMatchObject({ complete: false, prouveJusquA: null });
      // Le retrait effacé n'apparaît nulle part ; la borne dit seulement qu'après l'ancre, on ne sait pas.
      expect(await juge(perimee)).toMatchObject({
        complete: false,
        prouveJusquA: perimee.le,
        depuisLaCopie: [],
        motifs: ['retraits inconnus entre la dernière ancre et la coupure'],
      });
      const demarrer = (ancre: typeof aJour) =>
        creerStockageJournalise(stockage, {
          ...{ cles: CLES, ancre, horloge: maintenant, journal: { info: () => undefined, error: () => undefined } },
          temoin: { ...creerTemoinDossier(dossier, CLES), toutLire: async () => tronque },
        }).controler();
      expect(await demarrer(aJour)).toContain('des réglages manque à la base');
      // Jusqu'au 29 décembre 2026, cette base ramenée en arrière s'ouvrait. Ce qui reste : tests/partages/revocations-fraicheur.ts.
      expect(await demarrer(perimee)).toBe(`ancre périmée : les retraits faits après ${perimee.le} sont inconnus.`);
    });

    it('point de départ retouché, déplacé ou d’une autre clé : rien n’est prouvé', async () => {
      copies.splice(0, 2);
      const s = await situation();
      const court = simulerEcheance(CLES, s.entrees, calculerEcheance(CLES, s), maintenant());
      const depart = court.depart!;
      expect(departValide(CLES, depart)).toBe(true);
      expect(departValide(deriverCles(Buffer.alloc(32, 3)), depart)).toBe(false);
      const quatre = s.entrees[3]!;
      for (const faux of [
        { ...depart, le: '2026-01-02T10:00:00.000Z' },
        { ...depart, numero: 4, empreinte: quatre.empreinte, le: quatre.le },
        { ...depart, signature: '' },
        null,
      ]) {
        expect(await juger(copies[0]!.stockage, { ...court, depart: faux })).toMatchObject({
          complete: false,
          depuisLaCopie: [],
        });
      }
      expect(defautsDeSuite(CLES, court.gardees.slice(1), depart)).not.toEqual([]);
    });
  });
}
