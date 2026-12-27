import { suiteAllureArrondi } from '../partages/allure-arrondi';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';
decrireSiPostgres('PostgreSQL', () => suiteAllureArrondi(stockagePostgresDeTest));
