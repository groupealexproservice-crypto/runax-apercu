import { suiteChargeActivites } from '../partages/charge-activites';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteChargeActivites(stockagePostgresDeTest));
