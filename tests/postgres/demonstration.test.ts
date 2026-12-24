import { suiteDemonstration } from '../partages/demonstration';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteDemonstration(stockagePostgresDeTest));
