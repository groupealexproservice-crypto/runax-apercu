import { suiteSecP1dCoachMutations } from '../partages/sec-p1d-coach-mutations';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteSecP1dCoachMutations(stockagePostgresDeTest, true));
