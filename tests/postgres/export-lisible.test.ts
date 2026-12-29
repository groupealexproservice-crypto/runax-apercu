import { creerStockagePostgres } from '@/lib/serveur/depots/postgres';
import { migrerVersPostgres } from '@/lib/serveur/migration/transfert';
import { suiteExportLisible } from '../partages/export-lisible';
import { creerSchemaDeTest, decrireSiPostgres } from './aide';

decrireSiPostgres('PostgreSQL', () => {
  suiteExportLisible(async (donnees) => {
    const base = await creerSchemaDeTest();
    const { rows } = await base.pool.query<{ nom: string }>('SELECT current_database() AS nom');
    try {
      await migrerVersPostgres(donnees, base.pool, { baseConfirmee: rows[0]!.nom });
    } catch (erreur) {
      await base.fermer();
      throw erreur;
    }
    return { stockage: creerStockagePostgres(base.pool), fermer: () => base.fermer() };
  }, 'postgres');
});
