import { suiteSecP1cCoachRevocation } from '../partages/sec-p1c-coach-revocation';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteSecP1cCoachRevocation(stockagePostgresDeTest, true));
