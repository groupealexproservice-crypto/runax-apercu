import { suiteIdentitesSuivi } from '../partages/identites-suivi';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteIdentitesSuivi(stockagePostgresDeTest));
