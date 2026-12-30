import { suiteStrategiesCourse } from '../partages/strategies-course';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteStrategiesCourse(stockagePostgresDeTest));
