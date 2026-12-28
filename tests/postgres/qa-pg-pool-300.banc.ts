/** Banc volontaire. Chaque série recrée ses comptes fictifs et utilise les délais de l’application. */
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { describe, expect, it } from 'vitest';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import type { Stockage } from '@/lib/serveur/depots';
import { creerPoolPostgres, creerStockagePostgres } from '@/lib/serveur/depots/postgres';
import { defautsDeSuite, deriverCles } from '@/lib/serveur/revocations/journal';
import { creerStockageJournalise } from '@/lib/serveur/revocations/stockage';
import { creerTemoinDossier } from '@/lib/serveur/revocations/temoin';
import { insererUsagers, usagerDeTest } from '../partages/stockages';
import { creerSchemaDeTest } from './aide';
import { mesurerPool } from './qa-pg-pool-300-mesures';

const NOMBRE = 300;
const CONTROLE = 10;
const NOM_APPLICATION = 'runax-qa-pg-pool-300';
const cas = ['repos', 'cpu'].flatMap((profil) => [1, 2, 3].map((serie) => ({ profil, serie })));

async function demarrerCharge(profil: string): Promise<Worker | null> {
  if (profil !== 'cpu') return null;
  // Un seul fil de calcul, avec une pause entre les périodes de travail. Aucun job SQL supplémentaire.
  const worker = new Worker(
    `const { parentPort } = require('node:worker_threads');
     setInterval(() => {
       const fin = performance.now() + 85;
       while (performance.now() < fin) {}
     }, 100);
     parentPort.postMessage(null);`,
    { eval: true },
  );
  try {
    await once(worker, 'message');
    return worker;
  } catch (erreur) {
    await worker.terminate();
    throw erreur;
  }
}

function resume(resultats: PromiseSettledResult<unknown>[]) {
  const refuses = resultats.filter((r) => r.status === 'rejected');
  const expirations = refuses.filter((r) => r.reason?.message === 'timeout exceeded when trying to connect').length;
  return { attendus: resultats.length, confirms: resultats.length - refuses.length, expirations };
}

describe('QA-PG-POOL-300', () => {
  it.each(cas)(
    '$profil / série $serie',
    async ({ profil, serie }) => {
      const schema = await creerSchemaDeTest();
      const dossier = await mkdtemp(path.join(tmpdir(), 'runax-qa-pg-pool-'));
      const url = new URL(schema.url);
      url.searchParams.set('options', `-c search_path=${schema.schema}`);
      const pool = creerPoolPostgres(url.href, { nomApplication: NOM_APPLICATION });
      const base = creerStockagePostgres(pool);
      const cles = deriverCles(randomBytes(32));
      const temoin = creerTemoinDossier(dossier, cles);
      const journal = creerStockageJournalise(base, {
        cles,
        temoin,
        journal: { info: () => undefined, error: () => undefined },
      });
      let charge: Worker | null = null;
      try {
        const debut = performance.now();
        const principaux = Array.from({ length: NOMBRE }, (_, i) => `qa-retrait-${i}`);
        const legers = Array.from({ length: CONTROLE }, (_, i) => `qa-controle-${i}`);
        const tous = [...principaux, ...legers];
        await insererUsagers(base, ...tous.map((id) => usagerDeTest(id)));
        for (const id of tous) await accorderConsentement(id, 'sante', 'fr', { stockage: base });
        for (const id of principaux) await accorderConsentement(id, 'recuperation', 'fr', { stockage: base });
        expect(await journal.battre()).toBe(true);
        const initialisationMs = Math.round(performance.now() - debut);
        const version = await schema.pool.query<{ server_version: string }>('SHOW server_version');

        const phase = async (ids: string[], type: 'sante' | 'recuperation', stockage: Stockage) => {
          const { resultat, ...mesures } = await mesurerPool(pool, schema.pool, NOM_APPLICATION, () =>
            Promise.allSettled(ids.map((id) => retirerConsentement(id, type, { stockage }))),
          );
          return { ...resume(resultat), ...mesures };
        };
        charge = await demarrerCharge(profil);
        const leger = await phase(legers, 'sante', journal);
        const sansJournal = await phase(principaux, 'recuperation', base);
        const avecJournal = await phase(principaux, 'sante', journal);
        await charge?.terminate();
        charge = null;

        const { rows } = await schema.pool.query<{ type: string; retires: number }>(
          `SELECT type_consentement AS type, count(*) FILTER (WHERE retire_le IS NOT NULL)::int AS retires
         FROM consentements GROUP BY type_consentement`,
        );
        const entrees = (await base.lire((d) => d.revocations.liste())).sort((a, b) => a.numero - b.numero);
        const preuve = await temoin.toutLire();
        const continu = defautsDeSuite(cles, entrees).length === 0 && defautsDeSuite(cles, preuve.entrees).length === 0;
        const concordant =
          preuve.illisibles.length === 0 &&
          preuve.entrees.length === entrees.length &&
          preuve.entrees.every((e, i) => e.empreinte === entrees[i]?.empreinte);
        const dernier = entrees.at(-1)?.numero;
        const confirme = preuve.confirme === dernier;
        const retiresSante = rows.find((ligne) => ligne.type === 'sante')?.retires;
        const retiresRecuperation = rows.find((ligne) => ligne.type === 'recuperation')?.retires;
        const journalSante = entrees.filter((entree) => entree.type === 'sante').length;

        process.stdout.write(
          `QA-PG-POOL-300 ${JSON.stringify({
            profil,
            serie,
            node: process.version,
            postgres: version.rows[0]?.server_version,
            initialisationMs,
            leger,
            sansJournal,
            avecJournal,
            retiresSante,
            retiresRecuperation,
            journalSante,
            continu,
            concordant,
            confirme,
          })}\n`,
        );
        expect({ retiresSante, retiresRecuperation, journalSante, continu, concordant, confirme }).toEqual({
          retiresSante: leger.confirms + avecJournal.confirms,
          retiresRecuperation: sansJournal.confirms,
          journalSante: leger.confirms + avecJournal.confirms,
          continu: true,
          concordant: true,
          confirme: true,
        });
        expect([leger.confirms, sansJournal.confirms, avecJournal.confirms]).toEqual([CONTROLE, NOMBRE, NOMBRE]);
      } finally {
        await charge?.terminate();
        await base.fermer();
        await schema.fermer();
        await rm(dossier, { recursive: true, force: true });
      }
    },
    90_000,
  );
});
