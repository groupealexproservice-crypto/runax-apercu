import { suiteApresFinDeSuivi } from '../partages/apres-fin-de-suivi';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteApresFinDeSuivi(stockagePostgresDeTest, true));
