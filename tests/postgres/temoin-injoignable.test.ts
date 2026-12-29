import { suiteTemoinInjoignable } from '../partages/temoin-injoignable';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteTemoinInjoignable(stockagePostgresDeTest));
