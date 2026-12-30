import { suiteReferencesAllure } from '../partages/references-allure';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteReferencesAllure(stockagePostgresDeTest));
