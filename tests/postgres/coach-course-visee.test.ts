import { suiteCoachCourseVisee } from '../partages/coach-course-visee';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteCoachCourseVisee(stockagePostgresDeTest));
