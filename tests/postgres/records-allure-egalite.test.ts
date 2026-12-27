import { suiteRecordsAllure } from '../partages/records-allure-egalite';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteRecordsAllure(stockagePostgresDeTest));
