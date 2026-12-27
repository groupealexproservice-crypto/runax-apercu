import { suiteConfidentialiteCharge } from '../partages/confidentialite-charge';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';
decrireSiPostgres('PostgreSQL', () => suiteConfidentialiteCharge(stockagePostgresDeTest));
