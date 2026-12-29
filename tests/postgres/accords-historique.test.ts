import { suiteAccordsHistorique } from '../partages/accords-historique';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteAccordsHistorique(stockagePostgresDeTest));
