import { suiteCoachSortiesUneFois } from '../partages/coach-sorties-une-fois';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteCoachSortiesUneFois(stockagePostgresDeTest));
