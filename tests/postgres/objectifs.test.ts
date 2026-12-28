import { suiteObjectifs } from '../partages/objectifs';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';
decrireSiPostgres('PostgreSQL', () => suiteObjectifs(stockagePostgresDeTest));
