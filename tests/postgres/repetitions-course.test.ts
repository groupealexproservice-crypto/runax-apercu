import { suiteRepetitionsCourse } from '../partages/repetitions-course';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteRepetitionsCourse(stockagePostgresDeTest));
