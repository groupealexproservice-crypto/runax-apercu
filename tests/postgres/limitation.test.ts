/**
 * Limitation des tentatives sur PostgreSQL : la suite partagée (tests/partages/limitation.ts), puis ce qui n'existe
 * qu'avec la base — plusieurs instances de l'application sur la même base, des tentatives simultanées, la table
 * elle-même (empreintes seulement, non journalisée).
 */
import { createHash } from 'node:crypto';
import pg from 'pg';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Stockage } from '@/lib/serveur/depots';
import { creerStockagePostgres } from '@/lib/serveur/depots/postgres';
import { autoriser, empreinteCle } from '@/lib/serveur/limitation';
import { suiteLimitation } from '../partages/limitation';
import { creerSchemaDeTest, decrireSiPostgres, stockagePostgresDeTest, URL_TEST, type SchemaDeTest } from './aide';

const MAINTENANT = new Date('2026-12-14T12:00:00.000Z');
const MINUTE = 60 * 1000;

decrireSiPostgres('PostgreSQL', () => {
  suiteLimitation(stockagePostgresDeTest);

  describe('limitation partagée par plusieurs instances', () => {
    let base: SchemaDeTest;
    /** Pools des autres instances : chacune a ses propres connexions vers la même base. */
    let autresPools: pg.Pool[] = [];
    let instances: Stockage[] = [];

    beforeEach(async () => {
      base = await creerSchemaDeTest();
      autresPools = [1, 2].map(
        () =>
          new pg.Pool({ connectionString: URL_TEST ?? undefined, options: `-c search_path=${base.schema}`, max: 6 }),
      );
      instances = [base.pool, ...autresPools].map((pool) => creerStockagePostgres(pool));
    });

    afterEach(async () => {
      await Promise.all(autresPools.map((pool) => pool.end()));
      await base.fermer();
    });

    const essai = (instance: Stockage, cle: string, maximum: number) =>
      autoriser(cle, maximum, 15 * MINUTE, { stockage: instance, maintenant: MAINTENANT });

    it('deux instances sur la même base appliquent une seule limite', async () => {
      const [une, autre] = instances as [Stockage, Stockage];
      expect(await essai(une, 'connexion-ip:203.0.113.20', 2)).toBe(true);
      expect(await essai(autre, 'connexion-ip:203.0.113.20', 2)).toBe(true);
      // Chaque instance a vu une seule tentative, mais la limite est commune : la troisième est refusée partout.
      expect(await essai(une, 'connexion-ip:203.0.113.20', 2)).toBe(false);
      expect(await essai(autre, 'connexion-ip:203.0.113.20', 2)).toBe(false);
    });

    it('une rafale simultanée sur trois instances ne dépasse jamais le maximum', async () => {
      const resultats = await Promise.all(
        Array.from({ length: 30 }, (_, i) =>
          essai(instances[i % instances.length] as Stockage, 'connexion-courriel:rafale@example.test', 5),
        ),
      );
      expect(resultats.filter(Boolean)).toHaveLength(5);
      const { rows } = await base.pool.query<{ n: number }>('SELECT count(*)::int AS n FROM limitation_tentatives');
      expect(rows[0]?.n).toBe(5);
    });

    it('seule l’empreinte de la clé est écrite : ni l’adresse IP ni le courriel', async () => {
      const [une] = instances as [Stockage];
      await essai(une, 'connexion-courriel:personne@example.test', 3);
      await essai(une, 'connexion-ip:203.0.113.21', 3);
      const { rows } = await base.pool.query<{ cle: string }>('SELECT cle FROM limitation_tentatives ORDER BY cle');
      expect(rows.map((r) => r.cle)).toEqual(
        [empreinteCle('connexion-courriel:personne@example.test'), empreinteCle('connexion-ip:203.0.113.21')].sort(),
      );
      expect(JSON.stringify(rows)).not.toMatch(/example\.test|203\.0\.113/);
      expect(empreinteCle('connexion-ip:203.0.113.21')).toBe(
        createHash('sha256').update('connexion-ip:203.0.113.21').digest('hex'),
      );
    });

    it('la table refuse une clé en clair et n’est pas journalisée', async () => {
      await expect(
        base.pool.query('INSERT INTO limitation_tentatives (cle, horodatage) VALUES ($1, now())', [
          'connexion-ip:203.0.113.22',
        ]),
      ).rejects.toThrow(/limitation_tentatives_cle_check/);
      const { rows } = await base.pool.query<{ persistance: string }>(
        `SELECT c.relpersistence AS persistance FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
         WHERE n.nspname = $1 AND c.relname = 'limitation_tentatives'`,
        [base.schema],
      );
      expect(rows).toEqual([{ persistance: 'u' }]);
    });
  });
});
