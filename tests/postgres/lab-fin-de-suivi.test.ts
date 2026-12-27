import { suiteLabFinDeSuivi } from '../partages/lab-fin-de-suivi';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteLabFinDeSuivi(stockagePostgresDeTest, true));
