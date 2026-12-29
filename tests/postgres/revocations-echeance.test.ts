import { suiteEcheance } from '../partages/revocations-echeance';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteEcheance(stockagePostgresDeTest));
