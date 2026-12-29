import { suitePasseport } from '../partages/carriere';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';
decrireSiPostgres('PostgreSQL', () => suitePasseport(stockagePostgresDeTest));
