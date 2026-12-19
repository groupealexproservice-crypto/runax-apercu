import { suiteConcurrence } from '../partages/concurrence';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteConcurrence(stockagePostgresDeTest));
