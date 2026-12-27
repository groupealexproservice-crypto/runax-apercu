import { suiteCalendrier } from '../partages/calendrier';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';
decrireSiPostgres('PostgreSQL', () => suiteCalendrier(stockagePostgresDeTest));
