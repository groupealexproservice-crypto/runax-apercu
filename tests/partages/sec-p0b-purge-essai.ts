/** Purge d’essai SEC-P0-B : gardes, mutations, JSON et PostgreSQL. Données et clés fictives. */
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CONTENU_MARQUE_ESSAI, MARQUE_ESSAI } from '@/lib/serveur/revocations/cles-gestion';
import { departValide } from '@/lib/serveur/revocations/echeance';
import { deriverCles, empreinteEntree, type EntreeRevocation } from '@/lib/serveur/revocations/journal';
import { MENTION_VALIDATION, purgerJournalEssai } from '@/lib/serveur/revocations/purge';
import { creerTemoinDossier, nomDEntree } from '@/lib/serveur/revocations/temoin';
import type { FabriqueStockage, StockageDeTest } from './stockages';

const JOUR = 24 * 60 * 60 * 1000;
const DEBUT = Date.parse('2026-10-01T10:00:00.000Z');
const GARDIENS = ['gardien-essai-a@example.test', 'gardien-essai-b@example.test'] as const;

async function ecrireJournal(dossier: string, cles: ReturnType<typeof deriverCles>, jours: readonly number[]) {
  const temoin = creerTemoinDossier(dossier, cles);
  const entrees: EntreeRevocation[] = [];
  for (const [i, jour] of jours.entries()) {
    const avant = entrees.at(-1);
    const numero = i + 1;
    const corps = {
      id: `p0b-${numero}`,
      numero,
      type: (numero === 1 ? 'ouverture' : numero === jours.length ? 'battement' : 'sante') as EntreeRevocation['type'],
      compte: 'c'.repeat(64),
      objet: 'd'.repeat(64),
      le: new Date(DEBUT + jour * JOUR).toISOString(),
      precedente: avant?.empreinte ?? '',
      finLot: numero,
    };
    const entree = { ...corps, empreinte: empreinteEntree(cles, corps) };
    expect(await temoin.ajouter(entree)).toBe(true);
    await temoin.confirmer(entree);
    entrees.push(entree);
  }
  return entrees;
}

export function suitePurgeEssai(fabrique: FabriqueStockage): void {
  describe('SEC-P0-B purge d’essai : gardes et mutations', () => {
    let racine: string;
    let dossier: string;
    let stockage: StockageDeTest;
    const cle = Buffer.alloc(32, 4);
    const cles = deriverCles(cle);

    beforeEach(async () => {
      racine = await mkdtemp(path.join(os.tmpdir(), 'runax-p0b-purge-'));
      dossier = path.join(racine, 'temoin');
      await mkdir(dossier, { recursive: true });
      await writeFile(path.join(dossier, MARQUE_ESSAI), `${CONTENU_MARQUE_ESSAI}\n`);
      stockage = await fabrique();
    });
    afterEach(async () => {
      await stockage.fermer();
      await rm(racine, { recursive: true, force: true });
    });

    const preparer = async () => {
      const entrees = await ecrireJournal(dossier, cles, [0, 5, 50, 60]);
      await stockage.stockage.transaction(async (d) => {
        for (const e of entrees) await d.revocations.inserer({ ...e, temoinLe: e.le });
      });
      return {
        dossier,
        cles,
        copies: [
          {
            nom: 'copie-j50',
            tete: 3,
            priseLe: new Date(DEBUT + 50 * JOUR).toISOString(),
            finRestaurabilite: new Date(DEBUT + 50 * JOUR).toISOString(),
            horsSite: true,
          },
        ],
        ancre: { numero: 4, empreinte: entrees[3]!.empreinte, le: entrees[3]!.le },
        maintenant: new Date(DEBUT + 60 * JOUR),
        gardienA: GARDIENS[0],
        gardienB: GARDIENS[1],
        inventaireAtteste: true,
        sauvegardesInterrompues: false,
        gel: null,
        stockage: stockage.stockage,
        journalAcces: path.join(racine, 'purge.log'),
        essai: true,
        appliquer: true,
        finaliteJuridiqueLevee: true,
        entrees,
      };
    };

    it('D7 : 35 jours au total (30 + 5), rien n’expire sans levée d’essai', async () => {
      const base = await preparer();
      const sansLevee = await purgerJournalEssai({ ...base, finaliteJuridiqueLevee: false });
      expect(sansLevee).toMatchObject({ jusqua: 0, appliquee: false, mention: MENTION_VALIDATION });
      expect((await creerTemoinDossier(dossier, cles).toutLire()).entrees).toHaveLength(4);
      const tropTot = await purgerJournalEssai({ ...base, maintenant: new Date(DEBUT + 35 * JOUR) });
      expect(tropTot).toMatchObject({ jusqua: 0, appliquee: false });
    });

    it('refuse hors essai, en production, sans double contrôle, dans le dépôt, dans les données, ou sur le témoin de service', async () => {
      const base = await preparer();
      await expect(purgerJournalEssai({ ...base, essai: false })).rejects.toThrow(/--essai/);
      await expect(purgerJournalEssai({ ...base, env: { RUNAX_ENVIRONNEMENT: 'production' } })).rejects.toThrow(
        /production/,
      );
      await expect(purgerJournalEssai({ ...base, gardienB: GARDIENS[0] })).rejects.toThrow(/distincts/);
      await expect(purgerJournalEssai({ ...base, gardienA: 'à désigner' })).rejects.toThrow(/à désigner/);
      await expect(purgerJournalEssai({ ...base, dossier: process.cwd() })).rejects.toThrow(/dépôt/);
      await expect(purgerJournalEssai({ ...base, env: { RUNAX_DATA_DIR: racine } })).rejects.toThrow(
        /données de l’application/,
      );
      await expect(purgerJournalEssai({ ...base, env: { RUNAX_REVOCATIONS_DOSSIER: dossier } })).rejects.toThrow(
        /témoin de service/,
      );
      await writeFile(path.join(dossier, MARQUE_ESSAI), 'essai\n');
      await expect(purgerJournalEssai(base)).rejects.toThrow(/synthetique/);
      expect((await creerTemoinDossier(dossier, cles).toutLire()).entrees).toHaveLength(4);
      expect(await stockage.stockage.lire((d) => d.revocations.compter())).toBe(4);
    });

    it('purge le dossier synthétique, puis une mutation du reste ou du départ n’est plus une preuve', async () => {
      const base = await preparer();
      const fait = await purgerJournalEssai(base);
      expect(fait).toMatchObject({ appliquee: true, jusqua: 2, retirees: 2, mention: MENTION_VALIDATION });
      const reste = await creerTemoinDossier(dossier, cles).toutLire();
      expect(reste.entrees.map((e) => e.numero)).toEqual([3, 4]);
      expect(await stockage.stockage.lire((d) => d.revocations.compter())).toBe(2);
      expect(departValide(cles, fait.depart!)).toBe(true);

      const fichier = path.join(dossier, nomDEntree(4));
      const octets = await readFile(fichier);
      octets[20] = octets[20]! ^ 0xff;
      await writeFile(fichier, octets);
      expect((await creerTemoinDossier(dossier, cles).toutLire()).illisibles).toContain(4);

      const depart = { ...fait.depart!, signature: '00'.repeat(32) };
      expect(departValide(cles, depart)).toBe(false);
    });
  });
}
