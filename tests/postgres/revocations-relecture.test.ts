/** Seconde contre-lecture du journal des révocations sur PostgreSQL : suite commune, puis verrous et pool réels. */
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import type { Stockage } from '@/lib/serveur/depots';
import { creerPoolPostgres, creerStockagePostgres } from '@/lib/serveur/depots/postgres';
import { creerStockageJournalise } from '@/lib/serveur/revocations/stockage';
import { creerTemoinDossier, type Temoin } from '@/lib/serveur/revocations/temoin';
import { attendre, clesRelecture, suiteRelecture } from '../partages/revocations-relecture';
import { insererUsagers, usagerDeTest } from '../partages/stockages';
import { creerSchemaDeTest, decrireSiPostgres, stockagePostgresDeTest, type SchemaDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => {
  suiteRelecture(stockagePostgresDeTest);

  describe('pool et délais réels de l’application, deux instances', () => {
    let schema: SchemaDeTest;
    let base: Stockage;
    let dossier: string;
    let temoin: Temoin;
    const ouvrir = (avec: Partial<Temoin> = {}) =>
      creerStockageJournalise(base, {
        cles: clesRelecture,
        temoin: { ...temoin, ...avec },
        journal: { info: () => undefined, error: () => undefined },
      });

    beforeEach(async () => {
      schema = await creerSchemaDeTest();
      const url = new URL(schema.url);
      url.searchParams.set('options', `-c search_path=${schema.schema}`);
      base = creerStockagePostgres(creerPoolPostgres(url.href, { journal: { error: () => undefined } }));
      dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-relecture-'));
      temoin = creerTemoinDossier(dossier, clesRelecture);
    });
    afterEach(async () => {
      await base.fermer();
      await schema.fermer();
      await rm(dossier, { recursive: true, force: true });
    });

    it('DÉFAUT CORRIGÉ · témoin lent mais sous son délai (1,5 s) : seize retraits simultanés, aucun refus, et les pages répondent', async () => {
      const ids = Array.from({ length: 16 }, (_, i) => `rel-p${i}`);
      await insererUsagers(base, ...ids.map((id) => usagerDeTest(id)));
      for (const id of ids) await accorderConsentement(id, 'sante', 'fr', { stockage: base });
      await ouvrir().battre();
      const stockage = ouvrir({ ajouter: (e) => attendre(1500).then(() => temoin.ajouter(e)) });
      const retraits = Promise.allSettled(ids.map((id) => retirerConsentement(id, 'sante', { stockage })));
      await attendre(200);
      // Une page ordinaire, sans rapport avec une révocation.
      const page = await base
        .lire((d) => d.usagers.parId(ids[0]!))
        .then(
          () => 'servie',
          (e: Error) => e.message,
        );
      const refus = (await retraits).flatMap((r) => (r.status === 'rejected' ? [String(r.reason.message)] : []));
      expect({ page, refus }).toEqual({ page: 'servie', refus: [] });
    }, 90_000);

    it('DÉFAUT CORRIGÉ · première activation, deux instances ensemble : aucune ne doit dire la base ancienne', async () => {
      let autre: Promise<boolean> | null = null;
      const premiere = ouvrir({
        dernier: async () => {
          autre ??= ouvrir().battre();
          await autre;
          return temoin.dernier();
        },
      });
      // battreJournal arrête le serveur sur cette erreur. Faux : l'autre a déjà ouvert le journal, il n'y a rien à dater.
      expect(await premiere.battre().catch((e: Error) => e.name + e.message)).toBe(false);
      expect(await ouvrir().controler()).toBeNull();
    });
  });
});
