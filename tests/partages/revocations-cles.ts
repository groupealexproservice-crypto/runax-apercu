/** Changement de clé du journal des révocations, sur les deux stockages. Données fictives. */
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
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
import { lireAncres } from '@/lib/serveur/revocations/ancres';
import { creerStockageJournalise, type ContexteRevocations } from '@/lib/serveur/revocations/stockage';
import {
  copierTemoin,
  creerTemoinDossier,
  nomDeConfirmation,
  nomDEntree,
  type Temoin,
} from '@/lib/serveur/revocations/temoin';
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
    const journaliser = (
      cles: ClesRevocations,
      dessous: Stockage = base.stockage,
      avec: Partial<Temoin> = {},
      reglages: Partial<ContexteRevocations> = {},
    ) =>
      creerStockageJournalise(dessous, {
        cles,
        temoin: { ...creerTemoinDossier(dossier, cles), ...avec },
        ...reglages,
        delaiTemoinMs: 10_000,
        reposTemoinMs: 0,
        horloge: () => new Date((heure += 1000)),
        journal: { info: (l: string) => void lignes.push(l), error: () => undefined },
      });
    const rangs = async () =>
      (await base.stockage.lire((d) => d.revocations.liste())).map((l) => rangDeCle(NOUVELLE, l));
    const demarrer = async (
      cles: ClesRevocations,
      reglages: Partial<ContexteRevocations> = {},
      dessous: Stockage = base.stockage,
    ) => {
      const refus: string[] = [];
      await verifierRevocationsAuDemarrage(
        () => journaliser(cles, dessous, {}, reglages),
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

    it('écriture lente de l’ancienne clé, arrivée après la nouvelle signature : reprise une seule fois', async () => {
      await retirer(
        'cle-b',
        journaliser(ANCIENNE, base.stockage, { ajouter: () => Promise.reject(new Error('lent')) }),
      );
      const lente = (await base.stockage.lire((d) => d.revocations.liste())).at(-1)!;
      const enRoute = (({ temoinLe: _, ...entree }) => entree)(lente);
      const vrai = creerTemoinDossier(dossier, NOUVELLE);
      let arrivee = false;
      const nouvelle = journaliser(NOUVELLE, base.stockage, {
        ajouter: async (e) => {
          if (!arrivee) await creerTemoinDossier(dossier, ANCIENNE).ajouter(enRoute);
          arrivee = true;
          return vrai.ajouter(e);
        },
      });
      expect(await nouvelle.battre({ force: true })).toBe(true);
      expect(await nouvelle.controler()).toBeNull();
      const lignesB = await base.stockage.lire((d) => d.revocations.liste());
      expect(lignesB.filter((l) => l.id === lente.id)).toHaveLength(1);
      expect(await rangs()).toEqual([1, 1, 1, 0]);
    });

    it('deux changements de suite : K1, K2, K3 prouvent ensemble depuis une copie d’avant ; K1 oubliée, rien', async () => {
      const troisieme = deriverCles(K3, [K2, K1]);
      await retirer('cle-b', journaliser(NOUVELLE));
      await retirer('cle-c', journaliser(troisieme));
      await journaliser(troisieme).battre({ force: true });
      expect(await demarrer(troisieme)).toEqual([]);
      const { ancres } = lireAncres(lignes.join('\n'));
      const juger = async (cles: ClesRevocations) => {
        const lecture = await creerTemoinDossier(dossier, cles).toutLire();
        const verdict = await evaluerPreuve(copie.stockage, lecture, ancres, cles, ancres.at(-1)!.le);
        return {
          complete: verdict.complete,
          comptes: [...(await retraitsProuvesPar(verdict, copie.stockage, cles)).keys()],
        };
      };
      expect(await juger(troisieme)).toEqual({ complete: true, comptes: expect.arrayContaining([...COMPTES]) });
      for (const cles of [deriverCles(K3, [K2]), deriverCles(K3, [K1])]) {
        expect(await juger(cles)).toEqual({ complete: false, comptes: [] });
        expect((await demarrer(cles)).join()).toContain('refusé');
      }
      // Une clé rangée dans le mauvais ordre passerait pour plus récente qu'elle n'est.
      expect((await demarrer(deriverCles(K3, [K1, K2]))).join()).toContain('refusé');
    });

    it('ancre des réglages : base et témoin vides, ou ramenés en arrière ensemble, sont refusés même le jour de l’activation', async () => {
      await journaliser(NOUVELLE).battre({ force: true });
      const { ancres } = lireAncres(lignes.join('\n'));
      const ancre = ancres.at(-1)!;
      expect(await demarrer(NOUVELLE, { ancre })).toEqual([]);
      expect(await demarrer(NOUVELLE, { ancre: ancres[0] })).toEqual([]);
      expect((await demarrer(NOUVELLE, { ancre: { ...ancre, empreinte: 'f'.repeat(64) } })).join()).toContain(
        'ancre 3',
      );
      // Les deux derniers fichiers du témoin et leur confirmation effacés, base d'avant : tout concorde, sauf l'ancre.
      for (const numero of [2, 3]) {
        await rm(path.join(dossier, nomDEntree(numero)));
        await rm(path.join(dossier, nomDeConfirmation(numero)));
      }
      expect(await demarrer(NOUVELLE, {}, copie.stockage)).toEqual([]);
      expect((await demarrer(NOUVELLE, { ancre }, copie.stockage)).join()).toContain('ancre 3');
      // Plus rien nulle part, activation autorisée.
      await copie.stockage.transaction((d) => d.revocations.supprimer({ numero: { min: 1 } }));
      await rm(dossier, { recursive: true });
      await mkdir(dossier);
      expect((await demarrer(NOUVELLE, { ancre, premiereActivation: true }, copie.stockage)).join()).toContain(
        'ancre 3',
      );
      expect(await copie.stockage.lire((d) => d.revocations.compter())).toBe(0);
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
