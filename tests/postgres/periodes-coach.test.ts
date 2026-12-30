import { suitePeriodesCoach } from '../partages/periodes-coach';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suitePeriodesCoach(stockagePostgresDeTest));
