import { suiteAccordsAncienNom } from '../partages/accords-ancien-nom';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteAccordsAncienNom(stockagePostgresDeTest));
