import { vi } from 'vitest';
import { creerStockagePostgres } from '@/lib/serveur/depots/postgres';
import type { Donnees } from '@/lib/serveur/modele';
import { exporterDepuisPostgres, migrerVersPostgres } from '@/lib/serveur/migration/transfert';
import { suiteCourrielsDAutrui } from '../partages/sec-p0a-courriels';
import { suiteLecturesDeLEquipe } from '../partages/sec-p0a-equipe';
import { suiteLecturesDAutrui, type BaseDeTest } from '../partages/sec-p0a-lectures';
import { suiteNombresDAutrui } from '../partages/sec-p0a-nombres';
import { creerSchemaDeTest, decrireSiPostgres } from './aide';

vi.mock('server-only', () => ({}));

const ouvrir = async (donnees: Donnees): Promise<BaseDeTest> => {
  const base = await creerSchemaDeTest();
  const { rows } = await base.pool.query<{ nom: string }>('SELECT current_database() AS nom');
  const nom = rows[0]?.nom ?? '';
  await migrerVersPostgres(donnees, base.pool, { baseConfirmee: nom });
  return {
    stockage: creerStockagePostgres(base.pool),
    brut: () => exporterDepuisPostgres(base.pool, nom),
    fermer: () => base.fermer(),
  };
};

decrireSiPostgres('PostgreSQL', () => {
  suiteLecturesDAutrui(ouvrir, 'touchées');
  suiteLecturesDeLEquipe(ouvrir);
  suiteNombresDAutrui(ouvrir, false);
  suiteCourrielsDAutrui(ouvrir);
});
