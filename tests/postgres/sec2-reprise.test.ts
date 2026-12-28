import { creerStockagePostgres } from '@/lib/serveur/depots/postgres';
import { exporterDepuisPostgres, migrerVersPostgres } from '@/lib/serveur/migration/transfert';
import { suiteContreLectureReprise } from '../partages/sec2-reprise';
import { creerSchemaDeTest, decrireSiPostgres } from './aide';

decrireSiPostgres('PostgreSQL', () =>
  suiteContreLectureReprise(async (donnees) => {
    const base = await creerSchemaDeTest();
    const { rows } = await base.pool.query<{ nom: string }>('SELECT current_database() AS nom');
    const nom = rows[0]?.nom ?? '';
    await migrerVersPostgres(donnees, base.pool, { baseConfirmee: nom });
    return {
      stockage: creerStockagePostgres(base.pool),
      brut: () => exporterDepuisPostgres(base.pool, nom),
      fermer: () => base.fermer(),
    };
  }),
);
