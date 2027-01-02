import { suitePurgeEssai } from '../partages/sec-p0b-purge-essai';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suitePurgeEssai(stockagePostgresDeTest));
