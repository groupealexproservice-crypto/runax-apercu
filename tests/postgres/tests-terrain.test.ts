import { suiteTestsTerrain } from '../partages/tests-terrain';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteTestsTerrain(stockagePostgresDeTest));
