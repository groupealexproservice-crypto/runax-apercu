import { suiteAjustementsAllure } from '../partages/ajustements-allure';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteAjustementsAllure(stockagePostgresDeTest));
