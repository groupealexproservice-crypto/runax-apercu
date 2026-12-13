import { suiteConservation } from '../partages/conservation';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteConservation(stockagePostgresDeTest));
