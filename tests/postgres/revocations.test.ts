import { suiteRevocations } from '../partages/revocations';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';
decrireSiPostgres('PostgreSQL', () => suiteRevocations(stockagePostgresDeTest));
