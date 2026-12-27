import { suiteChronoMinutes } from '../partages/chrono-minutes';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteChronoMinutes(stockagePostgresDeTest));
