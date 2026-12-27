import { describe, expect, it } from 'vitest';
import type pg from 'pg';
import { creerStockagePostgres, depotsSurClient } from '@/lib/serveur/depots/postgres';
import { sortieNeuve } from '@/lib/serveur/journal';
import {
  COLONNES_RAPPORT,
  sortieMinimaleFixture,
  suiteReportsMvp03MinimalQuery,
} from '../partages/reports-mvp03-minimal-query';
import { insererUsagers, usagerDeTest } from '../partages/stockages';
import { creerSchemaDeTest, decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => {
  suiteReportsMvp03MinimalQuery(stockagePostgresDeTest);
  describe('requête minimale sur serveur PostgreSQL réel', () => {
    it('capture du SQL réellement exécuté, une seule requête, colonnes exactes et NaN distance sans fabrication', async () => {
      const schema = await creerSchemaDeTest();
      const stockage = creerStockagePostgres(schema.pool);
      try {
        await insererUsagers(stockage, usagerDeTest('min-sql-a'), usagerDeTest('min-sql-b'));
        const a = sortieNeuve(
          'min-sql-a',
          sortieMinimaleFixture({ distanceM: Number.NaN, rpe: null }),
          'saisie',
          new Date(),
        );
        const b = sortieNeuve('min-sql-b', sortieMinimaleFixture(), 'saisie', new Date());
        const strava = sortieNeuve('min-sql-a', sortieMinimaleFixture({ distanceM: 12345 }), 'strava', new Date());
        await stockage.transaction(async (d) => {
          await d.sorties.inserer(a);
          await d.sorties.inserer(b);
          await d.sorties.inserer(strava);
        });
        const client = await schema.pool.connect();
        try {
          const appels: { text: string; values: unknown[] }[] = [];
          const observe = {
            query: async (requete: { text: string; values: unknown[] }) => {
              appels.push({ text: requete.text.replace(/\s+/g, ' ').trim(), values: requete.values });
              return client.query(requete);
            },
          } as unknown as pg.ClientBase;
          const lignes = await depotsSurClient(observe).sorties.pourRapportChargeVolumeDe('min-sql-a');
          expect(appels).toEqual([
            {
              text: 'SELECT id, date_sortie::text AS date, debut_le AS "debutLe", distance_m AS "distanceM", duree_s AS "dureeS", rpe, sport, origine, distincte, empreinte_fichier AS "empreinteFichier", cree_le AS "creeLe" FROM sorties WHERE auteur_id = $1 AND origine <> \'strava\' ORDER BY ordre',
              values: ['min-sql-a'],
            },
          ]);
          expect(lignes).toHaveLength(1);
          expect(Object.keys(lignes[0]!).sort()).toEqual(COLONNES_RAPPORT);
          expect(lignes[0]).toMatchObject({ id: a.id, distanceM: Number.NaN, rpe: null });
          expect(await depotsSurClient(observe).sorties.pourRapportChargeVolumeDe('min-sql-b')).toMatchObject([
            { id: b.id },
          ]);
          // PG smallint + contrainte RPE : une valeur hors bornes est refusée, et non transformée en zéro.
          await expect(client.query('UPDATE sorties SET rpe = 11 WHERE id = $1', [a.id])).rejects.toMatchObject({
            code: '23514',
          });
        } finally {
          client.release();
        }
      } finally {
        await schema.fermer();
      }
    });
  });
});
