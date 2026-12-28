import { suiteEffortRepris } from '../partages/effort-repris';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';
decrireSiPostgres('PostgreSQL', () => suiteEffortRepris(stockagePostgresDeTest));
