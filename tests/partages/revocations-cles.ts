/** Changement de clé du journal des révocations, sur les deux stockages. Données fictives. */
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import { verifierRevocationsAuDemarrage } from '@/lib/serveur/demarrage';
import type { Stockage } from '@/lib/serveur/depots';
import {
  defautsDeSuite,
  deriverCles,
  empreinteEntree,
  rangDeCle,
  type ClesRevocations,
} from '@/lib/serveur/revocations/journal';
import { evaluerPreuve, retraitsProuvesPar } from '@/lib/serveur/revocations/preuve';
import { creerStockageJournalise, lireAncres } from '@/lib/serveur/revocations/stockage';
import { copierTemoin, creerTemoinDossier } from '@/lib/serveur/revocations/temoin';
import { exporterDonneesDe, importerDonnees } from './revocations-copie';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const [K1, K2, K3] = [1, 2, 3].map((n) => Buffer.alloc(32, n)) as [Buffer, Buffer, Buffer];
const ANCIENNE = deriverCles(K1);
const NOUVELLE = deriverCles(K2, [K1]);
const COMPTES = ['cle-a', 'cle-b', 'cle-c'] as const;

export function suiteChangementDeCle(fabrique: FabriqueStockage): void {
  describe('changement de clé du journal des révocations', () => {
    let base: StockageDeTest;
    let copie: StockageDeTest;
    let dossier: string;
    let lignes: string[];
    let heure: number;
    const journaliser = (cles: ClesRevocations, dessous: Stockage = base.stockage) =>
      creerStockageJournalise(dessous, {
        cles,
        temoin: creerTemoinDossier(dossier, cles),
        delaiTemoinMs: 10_000,
        reposTemoinMs: 0,
        horloge: () => new Date((heure += 1000)),
        journal: { info: (l: string) => void lignes.push(l), error: () => undefined },
      });
    const rangs = async () =>
      (await base.stockage.lire((d) => d.revocations.liste())).map((l) => rangDeCle(NOUVELLE, l));
    const demarrer = async (cles: ClesRevocations) => {
      const refus: string[] = [];
      await verifierRevocationsAuDemarrage(
        () => journaliser(cles),
        () => undefined,
        { error: (l: string) => void refus.push(l), warn: () => undefined },
      );
      return refus;
    };
    const retirer = (id: string, stockage: Stockage) =>
      retirerConsentement(id, 'sante', { stockage, maintenant: new Date(heure) });
    /** La base refuse de valider : le témoin a déjà le lot. */
    const coupe = (cles: ClesRevocations) =>
      journaliser(cles, {
        ...base.stockage,
        transaction: (action) =>
          base.stockage.transaction(async (d) => {
            await action(d);
            throw new Error('coupure');
          }),
      });

    beforeEach(async () => {
      base = await fabrique();
      copie = await fabrique();
      dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-cle-'));
      lignes = [];
      heure = Date.parse('2026-12-20T10:00:00.000Z');
      await insererUsagers(base.stockage, ...COMPTES.map((id) => usagerDeTest(id)));
      const accord = { stockage: base.stockage, maintenant: new Date(heure) };
      for (const id of COMPTES) await accorderConsentement(id, 'sante', 'fr', accord);
      await journaliser(ANCIENNE).battre();
      await importerDonnees(copie.stockage, await exporterDonneesDe(base.stockage));
      await retirer('cle-a', journaliser(ANCIENNE));
    });
    afterEach(async () => {
      await base.fermer();
      await copie.fermer();
      await rm(dossier, { recursive: true, force: true });
    });

    it('anciens et nouveaux retraits prouvés ensemble, copie du témoin comprise', async () => {
      expect(await demarrer(NOUVELLE)).toEqual([]);
      await retirer('cle-b', journaliser(NOUVELLE));
      await journaliser(NOUVELLE).battre({ force: true });
      expect(await rangs()).toEqual([1, 1, 0, 0]);
      const dehors = `${dossier}-dehors`;
      try {
        expect(await copierTemoin(dossier, dehors, NOUVELLE)).toMatchObject({ copies: 4, illisibles: [] });
        const lecture = await creerTemoinDossier(dehors, NOUVELLE).toutLire();
        const { ancres } = lireAncres(lignes.join('\n'));
        const verdict = await evaluerPreuve(copie.stockage, lecture, ancres, NOUVELLE, ancres.at(-1)!.le);
        expect(verdict).toMatchObject({ complete: true, motifs: [] });
        expect([...(await retraitsProuvesPar(verdict, copie.stockage, NOUVELLE)).keys()].sort()).toEqual([
          'cle-a',
          'cle-b',
        ]);
      } finally {
        await rm(dehors, { recursive: true, force: true });
      }
    });

    it('clé perdue ou fausse : le serveur refuse, rien n’est prouvé, aucun accès ne revient', async () => {
      for (const cles of [deriverCles(K3), deriverCles(K2), deriverCles(K3, [K2])]) {
        expect((await demarrer(cles)).join()).toContain('refusé');
        const lecture = await creerTemoinDossier(dossier, cles)
          .toutLire()
          .catch(() => ({ entrees: [], illisibles: [1], confirme: 0 }));
        const verdict = await evaluerPreuve(copie.stockage, lecture, [], cles, new Date(heure).toISOString());
        expect(verdict).toMatchObject({ complete: false, prouveJusquA: null, depuisLaCopie: [] });
      }
      const accords = await base.stockage.lire((d) => d.consentements.de('cle-a'));
      expect(accords.filter((c) => c.retireLe === null)).toEqual([]);
      expect(await demarrer(NOUVELLE)).toEqual([]);
    });

    it('retrait interrompu sous l’ancienne clé, repris sous la nouvelle', async () => {
      await expect(retirer('cle-b', coupe(ANCIENNE))).rejects.toThrow('coupure');
      expect(await demarrer(NOUVELLE)).toEqual([]);
      const accords = await base.stockage.lire((d) => d.consentements.de('cle-b'));
      expect(accords.filter((c) => c.retireLe === null)).toEqual([]);
      expect(await rangs()).toEqual([1, 1, 1]);
    });

    it('instance restée sur l’ancienne clé : le retrait a lieu, sa preuve est remise par la nouvelle', async () => {
      await retirer('cle-b', journaliser(NOUVELLE));
      expect(await retirer('cle-c', journaliser(ANCIENNE))).toBe(true);
      const derniere = async () => (await base.stockage.lire((d) => d.revocations.liste())).at(-1)!;
      expect(await derniere()).toMatchObject({ type: 'sante', temoinLe: null });
      expect(await demarrer(NOUVELLE)).toEqual([]);
      expect((await derniere()).temoinLe).not.toBeNull();
      expect(await rangs()).toEqual([1, 1, 0, 0]);
    });

    it('clé remplacée, puis volée : elle n’ajoute plus rien de valable à la suite', async () => {
      await journaliser(NOUVELLE).battre({ force: true });
      const entrees = (await creerTemoinDossier(dossier, NOUVELLE).toutLire()).entrees;
      const derniere = entrees.at(-1)!;
      const corps = { ...derniere, id: 'forgee', numero: 4, finLot: 4, precedente: derniere.empreinte };
      const forgee = { ...corps, empreinte: empreinteEntree(ANCIENNE, corps) };
      expect(defautsDeSuite(NOUVELLE, [...entrees, forgee])).toEqual(['entrée 4 : signée par une clé déjà remplacée']);
      await creerTemoinDossier(dossier, ANCIENNE).ajouter(forgee);
      expect((await demarrer(NOUVELLE)).join()).toContain('refusé');
      expect(await rangs()).toEqual([1, 1, 0]);
    });
  });
}
