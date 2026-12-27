import { suiteVersionsAccord } from '../partages/versions-accord-recuperation';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteVersionsAccord(stockagePostgresDeTest));
