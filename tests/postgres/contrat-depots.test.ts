import { suiteContratDepots } from '../partages/contrat-depots';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteContratDepots(stockagePostgresDeTest));
