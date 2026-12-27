import { suiteRevocationLab } from '../partages/lab-revocation';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';
decrireSiPostgres('PostgreSQL', () => suiteRevocationLab(stockagePostgresDeTest));
